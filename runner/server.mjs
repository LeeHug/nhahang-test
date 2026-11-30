import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { spawn, execSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '..');
const PORT = Number(process.env.RUNNER_PORT || 4100);

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.mjs': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.zip': 'application/zip',
  '.txt': 'text/plain; charset=utf-8',
  '.woff2': 'font/woff2',
};

function loadCatalogMeta() {
  const filePath = path.join(ROOT_DIR, 'src', 'fixtures', 'testCasesMeta.ts');
  const raw = fs.readFileSync(filePath, 'utf8');
  const start = raw.indexOf('export const TEST_CASES_META');
  const end = raw.indexOf('export const TEST_CASES_BY_ID');
  const jsonText = raw
    .slice(start, end)
    .replace('export const TEST_CASES_META: TestCaseMeta[] = ', '')
    .trim()
    .replace(/;$/, '');
  return JSON.parse(jsonText);
}

const CATALOG_CASES = loadCatalogMeta();
const QA_PENDING_IDS = CATALOG_CASES.filter((c) => Array.isArray(c.qaIds) && c.qaIds.length > 0).map((c) => c.id);
const CONFIRMED_COUNT = CATALOG_CASES.length - QA_PENDING_IDS.length;

function checkChromiumInstalled() {
  const pwRoot = '/ms-playwright';
  try {
    if (fs.existsSync(pwRoot)) {
      const entries = fs.readdirSync(pwRoot);
      if (entries.some((e) => e.startsWith('chromium'))) return true;
    }
  } catch {}
  const cacheDir = path.join(process.env.HOME || '', '.cache', 'ms-playwright');
  try {
    if (fs.existsSync(cacheDir)) {
      const entries = fs.readdirSync(cacheDir);
      if (entries.some((e) => e.startsWith('chromium'))) return true;
    }
  } catch {}
  return false;
}

function checkJavaInstalled() {
  try {
    execSync('java -version', { stdio: 'ignore' });
    return true;
  } catch {
    return false;
  }
}

const state = {
  status: 'idle', // 'idle' | 'running'
  activeTarget: null,
  startedAt: null,
  finishedAt: null,
  exitCode: null,
  baseUrl: process.env.BASE_URL || 'http://localhost:3000',
  preserveDbState: process.env.PRESERVE_DB_STATE !== 'false',
  logs: [],
  activeChild: null,
};

function pushLog(line) {
  const clean = String(line).replace(/\u001b\[[0-9;]*m/g, '');
  if (!clean.trim()) return;
  state.logs.push(`[${new Date().toLocaleTimeString('vi-VN', { hour12: false })}] ${clean}`);
  if (state.logs.length > 600) {
    state.logs.splice(0, state.logs.length - 600);
  }
}

function getPlaywrightArgs(target) {
  const qaPattern = `(${QA_PENDING_IDS.join('|')})`;
  switch (target) {
    case 'demo-core':
      return ['test', 'tests/07-demo-selected.spec.ts'];
    case 'demo-14':
      return ['test', 'tests/06-live-demo.spec.ts'];
    case 'reg':
      return ['test', 'tests/01-register.spec.ts'];
    case 'log':
      return ['test', 'tests/02-login.spec.ts'];
    case 'bkg':
      return ['test', 'tests/03-booking-3steps.spec.ts'];
    case 'cnf':
      return ['test', 'tests/04-conflict-concurrency.spec.ts'];
    case 'mgt':
      return ['test', 'tests/05-lookup-cancel.spec.ts'];
    case 'confirmed-only':
      return [
        'test',
        'tests/01-register.spec.ts',
        'tests/02-login.spec.ts',
        'tests/03-booking-3steps.spec.ts',
        'tests/04-conflict-concurrency.spec.ts',
        'tests/05-lookup-cancel.spec.ts',
        '--grep-invert',
        qaPattern,
      ];
    case 'qa-only':
      return [
        'test',
        'tests/01-register.spec.ts',
        'tests/02-login.spec.ts',
        'tests/03-booking-3steps.spec.ts',
        'tests/04-conflict-concurrency.spec.ts',
        'tests/05-lookup-cancel.spec.ts',
        '--grep',
        qaPattern,
      ];
    case 'full-258':
    default:
      return [
        'test',
        'tests/01-register.spec.ts',
        'tests/02-login.spec.ts',
        'tests/03-booking-3steps.spec.ts',
        'tests/04-conflict-concurrency.spec.ts',
        'tests/05-lookup-cancel.spec.ts',
      ];
  }
}

function readJsonBody(req) {
  return new Promise((resolve) => {
    let raw = '';
    req.on('data', (chunk) => {
      raw += chunk;
      if (raw.length > 1024 * 1024) req.destroy();
    });
    req.on('end', () => {
      try {
        resolve(raw ? JSON.parse(raw) : {});
      } catch {
        resolve({});
      }
    });
  });
}

function sendJson(res, status, data) {
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
  });
  res.end(JSON.stringify(data));
}

function serveStaticFile(res, baseFolder, reqPath) {
  const safePath = path.normalize(decodeURIComponent(reqPath)).replace(/^(\.\.[/\\])+/, '');
  let fullPath = path.join(baseFolder, safePath);
  if (fs.existsSync(fullPath) && fs.statSync(fullPath).isDirectory()) {
    fullPath = path.join(fullPath, 'index.html');
  }
  if (!fullPath.startsWith(baseFolder) || !fs.existsSync(fullPath)) {
    res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('Not found');
    return;
  }
  const ext = path.extname(fullPath).toLowerCase();
  res.writeHead(200, { 'Content-Type': MIME_TYPES[ext] || 'application/octet-stream' });
  fs.createReadStream(fullPath).pipe(res);
}

const server = http.createServer(async (req, res) => {
  const parsed = new URL(req.url || '/', `http://localhost:${PORT}`);
  const pathname = parsed.pathname;

  if (pathname === '/api/runner/status' && req.method === 'GET') {
    const htmlExists = fs.existsSync(path.join(ROOT_DIR, 'playwright-report', 'index.html'));
    const allureExists = fs.existsSync(path.join(ROOT_DIR, 'allure-report', 'index.html'));
    const allureResultsExists = fs.existsSync(path.join(ROOT_DIR, 'allure-results'));
    const summaryExists = fs.existsSync(path.join(ROOT_DIR, 'reports', 'stlc-summary.json'));
    return sendJson(res, 200, {
      status: state.status,
      activeTarget: state.activeTarget,
      startedAt: state.startedAt,
      finishedAt: state.finishedAt,
      exitCode: state.exitCode,
      baseUrl: state.baseUrl,
      preserveDbState: state.preserveDbState,
      hasChromium: checkChromiumInstalled(),
      hasJava: checkJavaInstalled(),
      hasDisplay: Boolean(process.env.DISPLAY),
      hasHtmlReport: htmlExists,
      hasAllureReport: allureExists,
      hasAllureResults: allureResultsExists,
      hasStlcSummary: summaryExists,
      logs: state.logs,
    });
  }

  if (pathname === '/api/runner/target-health' && req.method === 'GET') {
    const targetUrl = (parsed.searchParams.get('url') || state.baseUrl || 'http://localhost:3000').replace(/\/$/, '');
    const t0 = Date.now();
    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 3500);
      const r = await fetch(`${targetUrl}/api/health`, { signal: controller.signal });
      clearTimeout(timer);
      const body = await r.json().catch(() => ({}));
      return sendJson(res, 200, {
        reachable: r.ok,
        status: r.status,
        latencyMs: Date.now() - t0,
        url: targetUrl,
        details: body,
      });
    } catch (err) {
      return sendJson(res, 200, {
        reachable: false,
        status: 0,
        latencyMs: Date.now() - t0,
        url: targetUrl,
        error: err?.message || 'Không kết nối được website đích',
      });
    }
  }

  if (pathname === '/api/runner/meta' && req.method === 'GET') {
    const modules = ['REG', 'LOG', 'BKG', 'CNF', 'MGT'].map((m) => {
      const items = CATALOG_CASES.filter((c) => c.module === m);
      return {
        code: m,
        label: items[0]?.moduleLabel || m,
        total: items.length,
        qaCount: items.filter((c) => c.qaIds?.length > 0).length,
        confirmedCount: items.filter((c) => !c.qaIds?.length).length,
        highPriorityCount: items.filter((c) => c.priority === 'Cao').length,
      };
    });
    return sendJson(res, 200, {
      totalCases: CATALOG_CASES.length,
      confirmedCount: CONFIRMED_COUNT,
      qaPendingCount: QA_PENDING_IDS.length,
      modules,
      cases: CATALOG_CASES,
    });
  }

  if (pathname === '/api/runner/summary' && req.method === 'GET') {
    const summaryPath = path.join(ROOT_DIR, 'reports', 'stlc-summary.json');
    if (!fs.existsSync(summaryPath)) {
      return sendJson(res, 200, { exists: false });
    }
    try {
      const data = JSON.parse(fs.readFileSync(summaryPath, 'utf8'));
      return sendJson(res, 200, { exists: true, ...data });
    } catch (err) {
      return sendJson(res, 500, { exists: false, error: err?.message });
    }
  }

  if (pathname === '/api/runner/run' && req.method === 'POST') {
    if (state.status === 'running') {
      return sendJson(res, 409, { error: 'Đang có một phiên kiểm thử khác đang chạy.' });
    }
    const body = await readJsonBody(req);
    const target = String(body.target || 'demo-core');
    const baseUrl = String(body.baseUrl || state.baseUrl || 'http://localhost:3000').trim().replace(/\/$/, '');
    const preserveDbState = body.preserveDbState !== undefined ? Boolean(body.preserveDbState) : true;
    const mobileOnly = Boolean(body.mobileOnly);

    state.status = 'running';
    state.activeTarget = target;
    state.startedAt = new Date().toISOString();
    state.finishedAt = null;
    state.exitCode = null;
    state.baseUrl = baseUrl;
    state.preserveDbState = preserveDbState;
    state.logs = [];

    const pwBin = path.join(ROOT_DIR, 'node_modules', '.bin', 'playwright');
    const args = getPlaywrightArgs(target);
    if (mobileOnly) {
      args.push('--project=mobile-375x812');
    } else {
      args.push('--project=chromium-desktop');
    }

    pushLog(`Khởi động Playwright (${target}) -> BASE_URL=${baseUrl} | PRESERVE_DB_STATE=${preserveDbState}`);
    const child = spawn(pwBin, args, {
      cwd: ROOT_DIR,
      env: {
        ...process.env,
        BASE_URL: baseUrl,
        PRESERVE_DB_STATE: preserveDbState ? 'true' : 'false',
        FORCE_COLOR: '0',
      },
    });
    state.activeChild = child;

    const handleChunk = (buf) => {
      const lines = buf.toString('utf8').split(/\r?\n/);
      for (const l of lines) pushLog(l);
    };
    child.stdout.on('data', handleChunk);
    child.stderr.on('data', handleChunk);

    child.on('close', (code) => {
      state.status = 'idle';
      state.activeChild = null;
      state.finishedAt = new Date().toISOString();
      state.exitCode = code;
      pushLog(`Hoàn tất thực thi (exit code: ${code}). Đã cập nhật STLC Summary & HTML Report.`);
    });

    return sendJson(res, 202, { started: true, target, baseUrl, preserveDbState });
  }

  if (pathname === '/api/runner/stop' && req.method === 'POST') {
    if (state.activeChild) {
      state.activeChild.kill('SIGTERM');
      pushLog('Tester đã dừng phiên chạy kiểm thử.');
    }
    state.status = 'idle';
    return sendJson(res, 200, { stopped: true });
  }

  if (pathname === '/api/runner/open-ui' && req.method === 'POST') {
    if (!process.env.DISPLAY) {
      return sendJson(res, 200, {
        launched: false,
        reason: 'NO_DISPLAY',
        message:
          'Môi trường server hiện tại không có màn hình desktop (headless Linux). Để mở Playwright UI Mode trực quan trên máy cá nhân, hãy chạy lệnh: npm run test:ui trong thư mục legourmet-bistro-automation.',
      });
    }
    const pwBin = path.join(ROOT_DIR, 'node_modules', '.bin', 'playwright');
    const uiChild = spawn(pwBin, ['test', '--ui'], {
      cwd: ROOT_DIR,
      detached: true,
      stdio: 'ignore',
      env: { ...process.env, BASE_URL: state.baseUrl },
    });
    uiChild.unref();
    return sendJson(res, 200, { launched: true, message: 'Đã mở cửa sổ Playwright UI Mode.' });
  }

  if (pathname === '/api/runner/generate-allure' && req.method === 'POST') {
    if (!checkJavaInstalled()) {
      return sendJson(res, 200, {
        generated: false,
        reason: 'NO_JAVA',
        message:
          'Dữ liệu allure-results đã sẵn sàng, nhưng máy chủ hiện tại chưa cài Java JRE để đóng gói HTML Allure. Trên máy cá nhân có Java, chạy: npm run allure:generate && npm run allure:open',
      });
    }
    try {
      const allureBin = path.join(ROOT_DIR, 'node_modules', '.bin', 'allure');
      execSync(`"${allureBin}" generate allure-results --clean -o allure-report`, { cwd: ROOT_DIR, stdio: 'pipe' });
      return sendJson(res, 200, { generated: true, url: '/allure-report/' });
    } catch (err) {
      return sendJson(res, 500, { generated: false, message: err?.message || 'Allure generate failed' });
    }
  }

  if (pathname.startsWith('/playwright-report')) {
    const sub = pathname.replace(/^\/playwright-report/, '') || '/';
    return serveStaticFile(res, path.join(ROOT_DIR, 'playwright-report'), sub);
  }

  if (pathname.startsWith('/allure-report')) {
    const sub = pathname.replace(/^\/allure-report/, '') || '/';
    return serveStaticFile(res, path.join(ROOT_DIR, 'allure-report'), sub);
  }

  if (pathname === '/' || pathname === '/index.html') {
    return serveStaticFile(res, path.join(__dirname, 'public'), 'index.html');
  }

  res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
  res.end('Not found');
});

server.listen(PORT, '0.0.0.0', () => {
  console.log(`Playwright Tester Runner Portal listening at http://0.0.0.0:${PORT}`);
  console.log(`Configured target SUT BASE_URL=${state.baseUrl}`);
});
