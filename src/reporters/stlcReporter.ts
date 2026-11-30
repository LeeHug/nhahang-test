import type { FullConfig, FullResult, Reporter, Suite, TestCase, TestResult } from '@playwright/test/reporter';
import fs from 'fs';
import path from 'path';
import { TEST_CASES_BY_ID, TEST_CASES_META, TestCaseMeta } from '../fixtures/testCasesMeta';

export type StlcBucket = 'confirmed' | 'qa-pending' | 'known-bug' | 'demo';

export interface StlcCaseRecord {
  id: string;
  title: string;
  file: string;
  module: 'REG' | 'LOG' | 'BKG' | 'CNF' | 'MGT' | 'DEMO';
  moduleLabel: string;
  subGroup: string;
  refRequirement: string;
  priority: string;
  technique: string;
  viewpointId: string;
  qaIds: string[];
  knownBugId: string | null;
  bucket: StlcBucket;
  status: 'passed' | 'failed' | 'timedOut' | 'skipped' | 'interrupted';
  durationMs: number;
  errorMessage?: string;
}

export interface BucketSummary {
  total: number;
  passed: number;
  failed: number;
  skipped: number;
  passRate: number;
}

export interface StlcSummaryReport {
  generatedAt: string;
  baseUrl: string;
  preserveDbState: boolean;
  overallStatus: FullResult['status'];
  durationMs: number;
  totalExecuted: number;
  totalCatalogCases: number;
  overall: BucketSummary;
  confirmedBaseline: BucketSummary & {
    exitCriteriaThreshold: number;
    exitDecision: 'GO' | 'NO-GO' | 'PENDING';
  };
  qaPending: BucketSummary & {
    catalogTotal: number;
  };
  knownIssues: BucketSummary;
  demoScenes: BucketSummary;
  byModule: Record<string, { label: string; catalogTotal: number } & BucketSummary>;
  cases: StlcCaseRecord[];
}

function summarize(items: StlcCaseRecord[]): BucketSummary {
  const total = items.length;
  const passed = items.filter((c) => c.status === 'passed').length;
  const failed = items.filter((c) => c.status === 'failed' || c.status === 'timedOut' || c.status === 'interrupted').length;
  const skipped = items.filter((c) => c.status === 'skipped').length;
  const effective = passed + failed;
  const passRate = effective > 0 ? Math.round((passed / effective) * 1000) / 10 : 0;
  return { total, passed, failed, skipped, passRate };
}

class StlcReporter implements Reporter {
  private startTime = Date.now();
  private records: StlcCaseRecord[] = [];
  private baseUrl = process.env.BASE_URL || 'http://localhost:3000';

  onBegin(config: FullConfig, _suite: Suite): void {
    this.startTime = Date.now();
    this.records = [];
    this.baseUrl = config.projects[0]?.use?.baseURL || process.env.BASE_URL || 'http://localhost:3000';
  }

  onTestEnd(test: TestCase, result: TestResult): void {
    const match = test.title.match(/\b(TC_(?:REG|LOG|BKG|CNF|MGT)_\d{3})\b/);
    const tcId = match ? match[1] : null;
    const meta: TestCaseMeta | undefined = tcId ? TEST_CASES_BY_ID[tcId] : undefined;

    let bucket: StlcBucket = 'confirmed';
    if (!meta) {
      bucket = 'demo';
    } else if (meta.qaIds && meta.qaIds.length > 0) {
      bucket = 'qa-pending';
    } else if (meta.knownBugId) {
      bucket = 'known-bug';
    }

    const relFile = path.relative(process.cwd(), test.location.file).replace(/\\/g, '/');
    const firstErr = result.errors?.[0]?.message || result.error?.message;
    const cleanErr = firstErr
      ? firstErr.replace(/\u001b\[[0-9;]*m/g, '').split('\n').slice(0, 4).join(' | ')
      : undefined;

    this.records.push({
      id: tcId || test.title.slice(0, 28),
      title: test.title,
      file: relFile,
      module: meta ? meta.module : 'DEMO',
      moduleLabel: meta ? meta.moduleLabel : 'Kịch bản Live Demo',
      subGroup: meta ? meta.subGroup : 'Demo Thuyết trình',
      refRequirement: meta ? meta.refRequirement : 'DEMO',
      priority: meta ? meta.priority : 'Cao',
      technique: meta ? meta.technique : 'E2E Flow',
      viewpointId: meta ? meta.viewpointId : 'DEMO',
      qaIds: meta ? meta.qaIds : [],
      knownBugId: meta ? meta.knownBugId : null,
      bucket,
      status: result.status,
      durationMs: result.duration,
      errorMessage: cleanErr,
    });
  }

  onEnd(result: FullResult): void {
    const confirmedCases = this.records.filter((r) => r.bucket === 'confirmed');
    const qaCases = this.records.filter((r) => r.bucket === 'qa-pending');
    const knownCases = this.records.filter((r) => r.bucket === 'known-bug');
    const demoCases = this.records.filter((r) => r.bucket === 'demo');

    const confirmedSummary = summarize(confirmedCases);
    const threshold = 90;
    const exitDecision: 'GO' | 'NO-GO' | 'PENDING' =
      confirmedSummary.passed + confirmedSummary.failed === 0
        ? 'PENDING'
        : confirmedSummary.passRate >= threshold
          ? 'GO'
          : 'NO-GO';

    const moduleDefs: Array<{ code: 'REG' | 'LOG' | 'BKG' | 'CNF' | 'MGT' | 'DEMO'; label: string }> = [
      { code: 'REG', label: 'Nhóm 1A — Đăng ký (TC_REG)' },
      { code: 'LOG', label: 'Nhóm 1B — Đăng nhập & Rate Limit (TC_LOG)' },
      { code: 'BKG', label: 'Nhóm 2 — Đặt bàn 3 bước (TC_BKG)' },
      { code: 'CNF', label: 'Nhóm 3 — Chống trùng lịch & Mutex (TC_CNF)' },
      { code: 'MGT', label: 'Nhóm 4 — Tra cứu & Tự hủy (TC_MGT)' },
      { code: 'DEMO', label: 'Kịch bản Demo Thuyết trình' },
    ];

    const byModule: StlcSummaryReport['byModule'] = {};
    for (const def of moduleDefs) {
      const modRecords = this.records.filter((r) => r.module === def.code);
      const catalogTotal =
        def.code === 'DEMO'
          ? modRecords.length
          : TEST_CASES_META.filter((m) => m.module === def.code).length;
      byModule[def.code] = {
        label: def.label,
        catalogTotal,
        ...summarize(modRecords),
      };
    }

    const report: StlcSummaryReport = {
      generatedAt: new Date().toISOString(),
      baseUrl: this.baseUrl,
      preserveDbState: process.env.PRESERVE_DB_STATE !== 'false',
      overallStatus: result.status,
      durationMs: Date.now() - this.startTime,
      totalExecuted: this.records.length,
      totalCatalogCases: TEST_CASES_META.length,
      overall: summarize(this.records),
      confirmedBaseline: {
        ...confirmedSummary,
        exitCriteriaThreshold: threshold,
        exitDecision,
      },
      qaPending: {
        ...summarize(qaCases),
        catalogTotal: TEST_CASES_META.filter((m) => m.qaIds && m.qaIds.length > 0).length,
      },
      knownIssues: summarize(knownCases),
      demoScenes: summarize(demoCases),
      byModule,
      cases: this.records,
    };

    const outDir = path.resolve(__dirname, '../../reports');
    fs.mkdirSync(outDir, { recursive: true });
    fs.writeFileSync(path.join(outDir, 'stlc-summary.json'), JSON.stringify(report, null, 2), 'utf8');
  }
}

export default StlcReporter;
