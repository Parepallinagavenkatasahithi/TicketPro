const API_BASE_URL = '/api/v1';

export class APIError extends Error {
  status: number;
  code: string;

  constructor(message: string, status: number, code: string = 'ERROR') {
    super(message);
    this.status = status;
    this.code = code;
  }
}

let refreshPromise: Promise<string | null> | null = null;

async function tryRefreshAccessToken(): Promise<string | null> {
  const refreshToken = localStorage.getItem('ticketpro_refresh_token');
  if (!refreshToken) return null;

  if (!refreshPromise) {
    refreshPromise = (async () => {
      try {
        const res = await fetch(`${API_BASE_URL}/auth/refresh`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
          body: JSON.stringify({ refresh_token: refreshToken }),
        });
        if (!res.ok) return null;
        const data = await res.json();
        if (data.access_token) {
          localStorage.setItem('ticketpro_token', data.access_token);
          if (data.refresh_token) {
            localStorage.setItem('ticketpro_refresh_token', data.refresh_token);
          }
          return data.access_token as string;
        }
        return null;
      } catch {
        return null;
      } finally {
        refreshPromise = null;
      }
    })();
  }
  return refreshPromise;
}

function clearSessionAndRedirect(): void {
  localStorage.removeItem('ticketpro_token');
  localStorage.removeItem('ticketpro_refresh_token');
  localStorage.removeItem('ticketpro_user');
  if (!window.location.pathname.includes('/login')) {
    window.location.href = '/login';
  }
}

export async function apiFetch<T>(
  endpoint: string,
  options: RequestInit = {},
  _retried: boolean = false
): Promise<T> {
  const token = localStorage.getItem('ticketpro_token');

  const headers: Record<string, string> = {
    'Accept': 'application/json',
    ...(options.headers as Record<string, string> || {}),
  };

  if (token && !headers['Authorization']) {
    headers['Authorization'] = `Bearer ${token}`;
  }

  if (!(options.body instanceof FormData) && !headers['Content-Type']) {
    headers['Content-Type'] = 'application/json';
  }

  const url = endpoint.startsWith('http') ? endpoint : `${API_BASE_URL}${endpoint}`;

  const response = await fetch(url, {
    ...options,
    headers,
  });

  if (response.status === 401) {
    const isAuthEndpoint = endpoint.startsWith('/auth/login') || endpoint.startsWith('/auth/refresh');
    if (!_retried && !isAuthEndpoint) {
      const nextToken = await tryRefreshAccessToken();
      if (nextToken) {
        return apiFetch<T>(
          endpoint,
          {
            ...options,
            headers: {
              ...((options.headers as Record<string, string>) || {}),
              Authorization: `Bearer ${nextToken}`,
            },
          },
          true
        );
      }
    }
    clearSessionAndRedirect();
  }

  if (!response.ok) {
    let errorMessage = 'An unexpected error occurred';
    let errorCode = 'SERVER_ERROR';
    try {
      const errorJson = await response.json();
      if (errorJson.error) {
        errorMessage = errorJson.error.message || errorMessage;
        errorCode = errorJson.error.code || errorCode;
      } else if (errorJson.detail) {
        errorMessage = typeof errorJson.detail === 'string' ? errorJson.detail : JSON.stringify(errorJson.detail);
      }
    } catch {
      errorMessage = response.statusText;
    }
    throw new APIError(errorMessage, response.status, errorCode);
  }

  if (response.status === 204) {
    return {} as T;
  }

  const contentType = response.headers.get('content-type');
  if (contentType && contentType.includes('text/csv')) {
    const text = await response.text();
    return text as unknown as T;
  }

  return response.json();
}

export const api = {
  getTickets: (params?: Record<string, string>) => {
    const query = params ? '?' + new URLSearchParams(params).toString() : '';
    return apiFetch<any[]>(`/tickets${query}`);
  },
  getTicket: (id: number) => apiFetch<any>(`/tickets/${id}`),
  createTicket: (data: any) => apiFetch<any>('/tickets', { method: 'POST', body: JSON.stringify(data) }),
  updateTicketStatus: (id: number, status: string, reason?: string) =>
    apiFetch<any>(`/tickets/${id}/status`, { method: 'PUT', body: JSON.stringify({ status, reason }) }),
  assignTicket: (id: number, agent_id: number, reason?: string) =>
    apiFetch<any>(`/tickets/${id}/assign`, { method: 'PUT', body: JSON.stringify({ agent_id, reason }) }),
  addComment: (id: number, content: string, is_internal_note: boolean = false) =>
    apiFetch<any>(`/tickets/${id}/comments`, { method: 'POST', body: JSON.stringify({ content, is_internal_note }) }),
  downloadAttachment: async (ticketId: number, attachmentId: number, fileName: string) => {
    const token = localStorage.getItem('ticketpro_token');
    const headers: Record<string, string> = {};
    if (token) {
      headers['Authorization'] = `Bearer ${token}`;
    }
    const response = await fetch(`${API_BASE_URL}/tickets/${ticketId}/attachments/${attachmentId}/download`, { headers });
    if (!response.ok) {
      throw new APIError('Failed to download attachment', response.status, 'DOWNLOAD_ERROR');
    }
    const blob = await response.blob();
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = fileName;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  },

  getAssets: () => apiFetch<any[]>('/assets'),
  createAsset: (data: any) => apiFetch<any>('/assets', { method: 'POST', body: JSON.stringify(data) }),
  getChangeRequests: () => apiFetch<any[]>('/change-requests'),
  createChangeRequest: (data: any) => apiFetch<any>('/change-requests', { method: 'POST', body: JSON.stringify(data) }),
  getProblems: () => apiFetch<any[]>('/problems'),
  createProblem: (data: any) => apiFetch<any>('/problems', { method: 'POST', body: JSON.stringify(data) }),
  getSurveys: () => apiFetch<any[]>('/surveys'),
  submitSurvey: (data: any) => apiFetch<any>('/surveys', { method: 'POST', body: JSON.stringify(data) }),
  getTimeEntries: (ticketId: number) => apiFetch<any[]>(`/time-tracking/tickets/${ticketId}`),
  logTime: (data: any) => apiFetch<any>('/time-tracking', { method: 'POST', body: JSON.stringify(data) }),
  getVendors: () => apiFetch<any[]>('/vendors'),
  createVendor: (data: any) => apiFetch<any>('/vendors', { method: 'POST', body: JSON.stringify(data) }),
  getSoftwareLicenses: () => apiFetch<any[]>('/vendors/licenses'),
  createSoftwareLicense: (data: any) => apiFetch<any>('/vendors/licenses', { method: 'POST', body: JSON.stringify(data) }),
  getContracts: () => apiFetch<any[]>('/contracts'),
  createContract: (data: any) => apiFetch<any>('/contracts', { method: 'POST', body: JSON.stringify(data) }),
  getOnCallRotations: () => apiFetch<any[]>('/on-call'),
  createOnCallRotation: (data: any) => apiFetch<any>('/on-call', { method: 'POST', body: JSON.stringify(data) }),
  createOnCallShift: (data: any) => apiFetch<any>('/on-call/shifts', { method: 'POST', body: JSON.stringify(data) }),
  getServiceCatalogCategories: () => apiFetch<any[]>('/service-catalog/categories'),
  getServiceCatalogItems: () => apiFetch<any[]>('/service-catalog/items'),
  getCustomFields: (entity: string = 'TICKET') => apiFetch<any[]>(`/custom-fields?target_entity=${entity}`),
  getEmailTemplates: () => apiFetch<any[]>('/email-templates'),
  getDashboardMetrics: () => apiFetch<any>('/analytics/dashboard'),
  getTicketTrends: (days: number = 30) => apiFetch<any[]>(`/analytics/trends?days=${days}`),
  getPriorityDistribution: () => apiFetch<any[]>('/analytics/priorities')
};
