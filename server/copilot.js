// Server-side Copilot: the API key lives only in the server's environment and never reaches the
// browser. The browser sends the system prompt, recent conversation and the question.
import Anthropic from '@anthropic-ai/sdk';

const MAX_CHARS = 60_000;

export function createCopilot(cfg) {
  if (!cfg.anthropicApiKey) return null;
  const client = new Anthropic({ apiKey: cfg.anthropicApiKey, baseURL: cfg.anthropicBaseUrl || undefined, timeout: 60_000, maxRetries: 2 });
  return async function ask({ system, messages }) {
    if (typeof system !== 'string' || !Array.isArray(messages) || !messages.length) {
      return { status: 400, body: { error: 'Malformed request' } };
    }
    const clean = messages.slice(-12).map((m) => ({
      role: m && m.role === 'assistant' ? 'assistant' : 'user',
      content: String((m && m.content) || ''),
    })).filter((m) => m.content);
    if (!clean.length || clean[0].role !== 'user') clean.unshift({ role: 'user', content: '(conversation start)' });
    if (system.length + clean.reduce((n, m) => n + m.content.length, 0) > MAX_CHARS) {
      return { status: 413, body: { error: 'Question too long' } };
    }
    try {
      const response = await client.beta.messages.create({
        model: cfg.copilotModel,
        max_tokens: 2000,
        output_config: { effort: 'low' },
        betas: ['server-side-fallback-2026-07-01'],
        fallbacks: 'default',
        system,
        messages: clean,
      });
      if (response.stop_reason === 'refusal') {
        return { status: 200, body: { text: '', refused: true } };
      }
      const text = response.content.filter((b) => b.type === 'text').map((b) => b.text).join('\n').trim();
      return { status: 200, body: { text } };
    } catch (e) {
      if (e instanceof Anthropic.RateLimitError) return { status: 429, body: { error: 'The AI service is busy. Try again in a moment.' } };
      if (e instanceof Anthropic.AuthenticationError || e instanceof Anthropic.PermissionDeniedError) {
        console.error('[copilot] API key rejected:', e.message);
        return { status: 502, body: { error: 'The AI service rejected the server key. Ask your administrator to check ANTHROPIC_API_KEY.' } };
      }
      if (e instanceof Anthropic.APIError) {
        console.error('[copilot] API error', e.status, e.message);
        return { status: 502, body: { error: `The AI service answered with an error (${e.status ?? 'network'}).` } };
      }
      console.error('[copilot] unexpected error', e);
      return { status: 500, body: { error: 'Copilot failed.' } };
    }
  };
}
