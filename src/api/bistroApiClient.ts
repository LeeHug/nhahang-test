import { APIRequestContext, APIResponse } from '@playwright/test';

export interface ApiCallResult<T = any> {
  status: number;
  json: T;
  response: APIResponse;
}

export class BistroApiClient {
  constructor(private request: APIRequestContext) {}

  async getHealth(): Promise<ApiCallResult> {
    const response = await this.request.get('/api/health');
    return { status: response.status(), json: await this.safeJson(response), response };
  }

  async login(
    identifier: string,
    password: string,
    extraHeaders?: Record<string, string>
  ): Promise<ApiCallResult> {
    const response = await this.request.post('/api/auth/login', {
      data: { identifier, password },
      headers: extraHeaders,
    });
    return { status: response.status(), json: await this.safeJson(response), response };
  }

  async verifyMe(token: string): Promise<ApiCallResult> {
    const response = await this.request.get('/api/auth/me', {
      headers: { Authorization: `Bearer ${token}` },
    });
    return { status: response.status(), json: await this.safeJson(response), response };
  }

  async registerUser(payload: Record<string, any>): Promise<ApiCallResult> {
    const response = await this.request.post('/api/users', { data: payload });
    return { status: response.status(), json: await this.safeJson(response), response };
  }

  async getTables(): Promise<ApiCallResult> {
    const response = await this.request.get('/api/tables');
    return { status: response.status(), json: await this.safeJson(response), response };
  }

  async lookupReservation(bookingCode: string, customerPhone: string): Promise<ApiCallResult> {
    const response = await this.request.post('/api/reservations/lookup', {
      data: { bookingCode, customerPhone },
    });
    return { status: response.status(), json: await this.safeJson(response), response };
  }

  async createReservation(
    payload: Record<string, any>,
    opts?: { token?: string; extraHeaders?: Record<string, string> }
  ): Promise<ApiCallResult> {
    const headers: Record<string, string> = { ...(opts?.extraHeaders || {}) };
    if (opts?.token) headers.Authorization = `Bearer ${opts.token}`;
    const response = await this.request.post('/api/reservations', {
      data: payload,
      headers,
    });
    return { status: response.status(), json: await this.safeJson(response), response };
  }

  async cancelReservation(
    bookingCode: string,
    customerPhone?: string,
    reason = 'QA Test Cleanup'
  ): Promise<ApiCallResult> {
    const data: Record<string, any> = { reason };
    if (customerPhone !== undefined) data.customerPhone = customerPhone;
    const response = await this.request.post(`/api/reservations/${encodeURIComponent(bookingCode)}/cancel`, {
      data,
    });
    return { status: response.status(), json: await this.safeJson(response), response };
  }

  async updateReservationStatus(
    bookingCodeOrId: string,
    status: 'pending' | 'confirmed' | 'seated' | 'completed' | 'cancelled',
    token: string
  ): Promise<ApiCallResult> {
    const response = await this.request.patch(`/api/reservations/${encodeURIComponent(bookingCodeOrId)}/status`, {
      data: { status },
      headers: { Authorization: `Bearer ${token}` },
    });
    return { status: response.status(), json: await this.safeJson(response), response };
  }

  async createConcurrentBookings(
    payloads: Array<Record<string, any>>,
    token?: string
  ): Promise<ApiCallResult[]> {
    return Promise.all(payloads.map((p) => this.createReservation(p, { token })));
  }

  static decodeJwt(token: string): Record<string, any> | null {
    try {
      const seg = token.split('.')[1];
      const norm = seg.replace(/-/g, '+').replace(/_/g, '/');
      const padded = norm + '='.repeat((4 - (norm.length % 4)) % 4);
      return JSON.parse(Buffer.from(padded, 'base64').toString('utf8'));
    } catch {
      return null;
    }
  }

  private async safeJson(res: APIResponse): Promise<any> {
    try {
      return await res.json();
    } catch {
      return {};
    }
  }
}
