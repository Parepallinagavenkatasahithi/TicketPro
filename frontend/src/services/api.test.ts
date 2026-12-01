import { describe, it, expect, vi, beforeEach } from 'vitest';
import { api, apiFetch, APIError } from './api';

describe('API client service', () => {
  beforeEach(() => {
    localStorage.clear();
    vi.restoreAllMocks();
  });

  it('attaches Bearer token and JSON content-type', async () => {
    localStorage.setItem('ticketpro_token', 'test-jwt-token');
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      headers: new Headers({ 'content-type': 'application/json' }),
      json: async () => ({ status: 'ok' }),
    });
    vi.stubGlobal('fetch', fetchMock);

    const res = await apiFetch<{ status: string }>('/health');
    expect(res.status).toBe('ok');
    expect(fetchMock).toHaveBeenCalledWith(
      '/api/v1/health',
      expect.objectContaining({
        headers: expect.objectContaining({
          Authorization: 'Bearer test-jwt-token',
          'Content-Type': 'application/json',
        }),
      })
    );
  });

  it('uses PUT and aligned payloads for ticket status and assignment', async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      headers: new Headers({ 'content-type': 'application/json' }),
      json: async () => ({ id: 10 }),
    });
    vi.stubGlobal('fetch', fetchMock);

    await api.updateTicketStatus(10, 'RESOLVED', 'Done');
    expect(fetchMock).toHaveBeenLastCalledWith(
      '/api/v1/tickets/10/status',
      expect.objectContaining({
        method: 'PUT',
        body: JSON.stringify({ status: 'RESOLVED', reason: 'Done' }),
      })
    );

    await api.assignTicket(10, 42, 'Escalated');
    expect(fetchMock).toHaveBeenLastCalledWith(
      '/api/v1/tickets/10/assign',
      expect.objectContaining({
        method: 'PUT',
        body: JSON.stringify({ agent_id: 42, reason: 'Escalated' }),
      })
    );

    await api.getPriorityDistribution();
    expect(fetchMock).toHaveBeenLastCalledWith('/api/v1/analytics/priorities', expect.anything());
  });

  it('throws APIError on structured backend failure', async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: false,
      status: 403,
      statusText: 'Forbidden',
      headers: new Headers({ 'content-type': 'application/json' }),
      json: async () => ({ error: { message: 'Permission denied', code: 'PERMISSION_DENIED' } }),
    });
    vi.stubGlobal('fetch', fetchMock);

    await expect(apiFetch('/users')).rejects.toThrow(APIError);
    await expect(apiFetch('/users')).rejects.toMatchObject({
      status: 403,
      code: 'PERMISSION_DENIED',
      message: 'Permission denied',
    });
  });

  it('automatically refreshes expired token on 401 and retries original request', async () => {
    localStorage.setItem('ticketpro_token', 'expired-access');
    localStorage.setItem('ticketpro_refresh_token', 'valid-refresh');

    const fetchMock = vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url === '/api/v1/auth/refresh') {
        return {
          ok: true,
          status: 200,
          headers: new Headers({ 'content-type': 'application/json' }),
          json: async () => ({ access_token: 'fresh-access', refresh_token: 'fresh-refresh' }),
        };
      }
      if (fetchMock.mock.calls.length === 1) {
        return {
          ok: false,
          status: 401,
          statusText: 'Unauthorized',
          headers: new Headers({ 'content-type': 'application/json' }),
          json: async () => ({ error: { message: 'Token expired', code: 'AUTHENTICATION_FAILED' } }),
        };
      }
      return {
        ok: true,
        status: 200,
        headers: new Headers({ 'content-type': 'application/json' }),
        json: async () => ({ id: 99, title: 'Refreshed payload' }),
      };
    });
    vi.stubGlobal('fetch', fetchMock);

    const data = await apiFetch<{ id: number; title: string }>('/tickets/99');
    expect(data.title).toBe('Refreshed payload');
    expect(localStorage.getItem('ticketpro_token')).toBe('fresh-access');
    expect(localStorage.getItem('ticketpro_refresh_token')).toBe('fresh-refresh');
    expect(fetchMock).toHaveBeenCalledTimes(3);
  });
});
