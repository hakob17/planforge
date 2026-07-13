import { ItemStatus, PlanDetail, PlanSummary } from './types';

const API_BASE = import.meta.env.VITE_API_BASE || 'http://localhost:3001/api';

let authToken = 'dev-user-123';

export function setAuthToken(token: string) {
  authToken = token;
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`${API_BASE}${path}`, {
    ...init,
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${authToken}`,
      ...(init?.headers || {})
    }
  });
  if (!res.ok) {
    let message = `Request failed (${res.status})`;
    try {
      const body = await res.json();
      if (body?.error) message = body.error;
    } catch {
      /* non-JSON error body */
    }
    throw new Error(message);
  }
  return res.json() as Promise<T>;
}

export const api = {
  listPlans: () => request<PlanSummary[]>('/plans'),

  getPlan: (id: string) => request<PlanDetail>(`/plans/${id}`),

  createPlan: (prompt: string, options: { duration?: string; level?: string }) =>
    request<PlanDetail>('/plans', {
      method: 'POST',
      body: JSON.stringify({ prompt, options })
    }),

  setItemStatus: (planId: string, itemId: string, status: ItemStatus) =>
    request<PlanDetail>(`/plans/${planId}/items/${itemId}`, {
      method: 'PATCH',
      body: JSON.stringify({ status })
    }),

  refinePlan: (planId: string, instruction: string) =>
    request<PlanDetail>(`/plans/${planId}/refine`, {
      method: 'POST',
      body: JSON.stringify({ instruction })
    }),

  deletePlan: (planId: string) =>
    request<{ success: boolean }>(`/plans/${planId}`, { method: 'DELETE' })
};
