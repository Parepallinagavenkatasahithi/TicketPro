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
});
