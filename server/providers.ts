import { getCredential } from './credential-store.js';
import type { ProviderStatus } from '../src/types.js';

type ProviderId = 'gemini' | 'openai' | 'glm' | 'ollama';
const labels: Record<ProviderId, string> = { gemini: 'Google Gemini', openai: 'OpenAI', glm: 'GLM / Zhipu AI', ollama: 'Ollama' };
const defaults: Record<ProviderId, string> = { gemini: 'gemini-2.5-flash', openai: 'gpt-4.1-mini', glm: 'glm-4.5', ollama: process.env.OLLAMA_MODEL ?? 'model required' };
function envKey(provider: ProviderId): string | undefined { return ({ gemini: process.env.GEMINI_API_KEY, openai: process.env.OPENAI_API_KEY, glm: process.env.GLM_API_KEY, ollama: undefined })[provider]; }
function credential(provider: Exclude<ProviderId, 'ollama'>): string | undefined { return envKey(provider) || getCredential(provider); }
export function getProviderStatuses(): ProviderStatus[] {
  return (['gemini','openai','glm','ollama'] as ProviderId[]).map((id) => {
    const key = id === 'ollama' ? undefined : credential(id);
    const configured = id === 'ollama' ? Boolean(process.env.OLLAMA_MODEL) : Boolean(key);
    return { id, label: labels[id], configured, source: envKey(id) ? 'environment' : key ? 'encrypted-store' : 'not-configured', model: defaults[id], ...(id === 'ollama' ? { localOnly: true } : {}) };
  });
}
function timeoutSignal(): AbortSignal { return AbortSignal.timeout(Number(process.env.PROVIDER_TIMEOUT_MS ?? 45000)); }
async function responseError(response: Response, provider: string): Promise<never> {
  let detail = '';
  try { const data = await response.json() as { error?: { message?: string }; message?: string }; detail = data.error?.message ?? data.message ?? ''; } catch { /* ignore response body */ }
  throw new Error(`${provider} request failed (${response.status})${detail ? `: ${detail.slice(0, 240)}` : ''}`);
}
export async function generateText(provider: ProviderId, prompt: string): Promise<string> {
  if (provider === 'ollama') return ollamaGenerate(prompt);
  const key = credential(provider);
  if (!key) throw new Error(`${labels[provider]} is not configured. Add its key in Provider connections or set the server environment variable.`);
  if (provider === 'gemini') {
    const model = process.env.GEMINI_MODEL ?? defaults.gemini;
    const response = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`, { method: 'POST', headers: { 'Content-Type': 'application/json', 'x-goog-api-key': key }, body: JSON.stringify({ contents: [{ parts: [{ text: prompt }] }], generationConfig: { responseMimeType: 'application/json', temperature: 0.7 } }), signal: timeoutSignal() });
    if (!response.ok) await responseError(response, 'Gemini');
    const data = await response.json() as { candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }> };
    const text = data.candidates?.[0]?.content?.parts?.map((part) => part.text ?? '').join('');
    if (!text) throw new Error('Gemini returned no text content.');
    return text;
  }
  const isOpenAI = provider === 'openai';
  const endpoint = isOpenAI ? 'https://api.openai.com/v1/chat/completions' : (process.env.GLM_BASE_URL ?? 'https://open.bigmodel.cn/api/paas/v4/chat/completions');
  const model = isOpenAI ? process.env.OPENAI_MODEL ?? defaults.openai : process.env.GLM_MODEL ?? defaults.glm;
  const response = await fetch(endpoint, { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${key}` }, body: JSON.stringify({ model, messages: [{ role: 'user', content: prompt }], temperature: 0.7, response_format: { type: 'json_object' } }), signal: timeoutSignal() });
  if (!response.ok) await responseError(response, labels[provider]);
  const data = await response.json() as { choices?: Array<{ message?: { content?: string } }> };
  const text = data.choices?.[0]?.message?.content;
  if (!text) throw new Error(`${labels[provider]} returned no text content.`);
  return text;
}
async function ollamaGenerate(prompt: string): Promise<string> {
  const base = (process.env.OLLAMA_BASE_URL ?? 'http://127.0.0.1:11434').replace(/\/$/, '');
  const model = process.env.OLLAMA_MODEL;
  if (!model) throw new Error('Ollama is disabled until OLLAMA_MODEL is configured. In self-hosted mode, set OLLAMA_BASE_URL and OLLAMA_MODEL on the backend. A cloud server cannot access your computer’s localhost.');
  const response = await fetch(`${base}/api/chat`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ model, messages: [{ role: 'user', content: prompt }], stream: false, format: 'json' }), signal: timeoutSignal() });
  if (!response.ok) await responseError(response, 'Ollama');
  const data = await response.json() as { message?: { content?: string } };
  if (!data.message?.content) throw new Error('Ollama returned no text content.');
  return data.message.content;
}
export async function testProvider(provider: ProviderId): Promise<string> {
  if (provider === 'ollama') { await ollamaGenerate('Reply with the single word READY.'); return `Ollama responded using ${defaults.ollama}.`; }
  await generateText(provider, 'Reply with the single word READY.');
  return `${labels[provider]} returned a successful API response using ${defaults[provider]}.`;
}
