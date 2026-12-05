import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import { z } from 'zod';
import { getProviderStatuses, testProvider, generateText } from './providers.js';
import { removeCredential, saveCredential } from './credential-store.js';
import { chargeCredits, getCreditBalance } from './credits.js';
import { makePlanPrompt, parsePlan } from './production.js';

const app = express();
const port = Number(process.env.PORT ?? 8787);
app.disable('x-powered-by');
app.use(cors({ origin: process.env.APP_ORIGIN?.split(',') ?? ['http://localhost:5173', 'http://127.0.0.1:5173'] }));
app.use(express.json({ limit: '128kb' }));
app.use((req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'no-referrer');
  next();
});

const keySchema = z.object({ key: z.string().min(8).max(500) });
const planSchema = z.object({ idea: z.string().trim().min(8).max(3000), duration: z.number().int().min(10).max(180), aspectRatio: z.enum(['9:16', '16:9', '1:1', '4:5']) });
const allowedProvider = z.enum(['gemini', 'openai', 'glm']);

app.get('/api/health', (_req, res) => res.json({ ok: true, mode: 'local-development', rendering: 'not-configured' }));
app.get('/api/providers/status', (_req, res) => res.json({ providers: getProviderStatuses() }));
app.post('/api/providers/:provider/key', (req, res) => {
  const provider = allowedProvider.safeParse(req.params.provider);
  const body = keySchema.safeParse(req.body);
  if (!provider.success || !body.success) return res.status(400).json({ error: 'Unsupported provider or invalid key.' });
  try { saveCredential(provider.data, body.data.key); return res.json({ saved: true }); }
  catch (error) { return res.status(400).json({ error: error instanceof Error ? error.message : 'Credential could not be stored.' }); }
});
app.delete('/api/providers/:provider/key', (req, res) => {
  const provider = allowedProvider.safeParse(req.params.provider);
  if (!provider.success) return res.status(400).json({ error: 'Unsupported provider.' });
  removeCredential(provider.data); return res.json({ removed: true });
});
app.post('/api/providers/:provider/test', async (req, res) => {
  const provider = allowedProvider.or(z.literal('ollama')).safeParse(req.params.provider);
  if (!provider.success) return res.status(400).json({ error: 'Unsupported provider.' });
  try { return res.json({ message: await testProvider(provider.data) }); }
  catch (error) { return res.status(502).json({ error: error instanceof Error ? error.message : 'Provider test failed.' }); }
});
app.get('/api/credits', (_req, res) => res.json(getCreditBalance()));
app.post('/api/production/plan', async (req, res) => {
  const input = planSchema.safeParse(req.body);
  if (!input.success) return res.status(400).json({ error: 'Provide an idea (8–3000 characters), duration (10–180 seconds), and supported aspect ratio.' });
  try {
    const balance = getCreditBalance();
    if (balance.dailyRemaining < 5 || balance.weeklyRemaining < 5) return res.status(429).json({ error: 'Insufficient internal credits. No model request was sent.' });
    const text = await generateText('gemini', makePlanPrompt(input.data));
    const plan = parsePlan(text, input.data);
    chargeCredits({ provider: 'gemini', model: process.env.GEMINI_MODEL ?? 'gemini-2.5-flash', task: 'production-plan', credits: 5 });
    return res.json({ project: plan });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Production planning failed.';
    const status = /not configured|API_MASTER_KEY|credentials/i.test(message) ? 503 : 502;
    return res.status(status).json({ error: message });
  }
});

app.listen(port, '0.0.0.0', () => console.log(`Cinematic Studio API listening on http://localhost:${port}`));
