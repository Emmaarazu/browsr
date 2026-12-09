import { getServerConfig } from '@/server/config/env';

export interface ChatMessageInput {
  role: 'system' | 'user' | 'assistant';
  content: string;
}

export interface AiCompletionResult {
  provider: string;
  model: string;
  content: string;
}

export async function generateReasoningCompletion(params: {
  messages: ChatMessageInput[];
  temperature?: number;
  maxTokens?: number;
}): Promise<AiCompletionResult> {
  const cfg = getServerConfig();
  const apiKey = (process.env.GROQ_API_KEY || '').trim();

  if (!apiKey) {
    const err = new Error('Groq AI provider is not configured. Set GROQ_API_KEY in server secrets.');
    (err as Error & { code?: string }).code = 'AI_PROVIDER_NOT_CONFIGURED';
    throw err;
  }

  const response = await fetch('https://api.groq.com/openai/v1/chat/completions', {
    method: 'POST',
    signal: AbortSignal.timeout(25000),
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      model: cfg.groqModel,
      messages: params.messages,
      temperature: params.temperature ?? 0.3,
      max_tokens: params.maxTokens ?? 1024,
    }),
  });

  if (!response.ok) {
    const errorText = await response.text().catch(() => '');
    throw new Error(`Groq API error (${response.status}): ${errorText.slice(0, 200)}`);
  }

  const json = (await response.json()) as {
    choices?: { message?: { content?: string | null } }[];
    model?: string;
  };

  const content = json.choices?.[0]?.message?.content?.trim();
  if (!content) {
    throw new Error('Groq API returned an empty response');
  }

  return {
    provider: 'groq',
    model: json.model || cfg.groqModel,
    content,
  };
}
