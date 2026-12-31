import { CRM_API_BASE, getToken } from '@/shared/api/client';

export type AiProviderName = 'OPENAI' | 'GEMINI' | 'ANTHROPIC';

export interface AiStatus {
  name: string;
  primaryProvider: AiProviderName;
  providers: Record<AiProviderName, { configured: boolean; model?: string }>;
  available: boolean;
  tools: string[];
}

export interface AiProposal {
  type: 'create_category' | 'create_product';
  payload: Record<string, unknown>;
  summary: string;
}

export interface AiChatResult {
  answer: string;
  provider: AiProviderName;
  proposals: AiProposal[];
}

export interface AiHistoryItem {
  role: 'user' | 'assistant';
  content: string;
}

/**
 * Calls the HopKid AI endpoints directly. The shared client aborts after 15 seconds, and a chat
 * with tool calls can take longer than that.
 */
async function aiRequest<T>(path: string, init: RequestInit = {}, timeoutMs = 90_000): Promise<T> {
  const token = getToken();
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const response = await fetch(`${CRM_API_BASE}${path}`, {
      ...init,
      headers: {
        'Content-Type': 'application/json',
        'X-Source-App': 'CRM_ADMIN',
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        ...(init.headers as Record<string, string> | undefined),
      },
      signal: controller.signal,
    });
    const body = await response.json().catch(() => ({}));
    if (!response.ok) {
      throw new Error(body?.message || body?.error?.message || `HopKid AI request failed (${response.status})`);
    }
    return body as T;
  } finally {
    clearTimeout(timer);
  }
}

export const hopkidAiApi = {
  status: async (): Promise<AiStatus> => (await aiRequest<{ data: AiStatus }>('/crm/ai/status')).data,

  chat: async (message: string, history: AiHistoryItem[], provider?: AiProviderName): Promise<AiChatResult> =>
    (
      await aiRequest<{ data: AiChatResult }>('/crm/ai/chat', {
        method: 'POST',
        body: JSON.stringify({ message, history, provider }),
      })
    ).data,

  /** Runs a proposal the user confirmed. The server allows only add actions. */
  confirm: (proposal: AiProposal) =>
    aiRequest<Record<string, unknown>>('/crm/ai/actions', {
      method: 'POST',
      body: JSON.stringify({ type: proposal.type, payload: proposal.payload }),
    }),
};
