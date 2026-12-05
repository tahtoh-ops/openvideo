import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
type Ledger = { day: string; week: string; dailyUsed: number; weeklyUsed: number; entries: Array<{ at: string; provider: string; model: string; task: string; credits: number }> };
const file = resolve(process.env.CREDIT_LEDGER_PATH ?? './data/credit-ledger.json');
const dayKey = (date: Date) => date.toISOString().slice(0, 10);
function weekKey(date: Date): string { const d = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate())); d.setUTCDate(d.getUTCDate() - ((d.getUTCDay() + 6) % 7)); return dayKey(d); }
function fresh(): Ledger { const now = new Date(); return { day: dayKey(now), week: weekKey(now), dailyUsed: 0, weeklyUsed: 0, entries: [] }; }
function read(): Ledger { try { return JSON.parse(readFileSync(file, 'utf8')) as Ledger; } catch { return fresh(); } }
function rollover(ledger: Ledger): Ledger { const now = new Date(); if (ledger.day !== dayKey(now)) { ledger.day = dayKey(now); ledger.dailyUsed = 0; } if (ledger.week !== weekKey(now)) { ledger.week = weekKey(now); ledger.weeklyUsed = 0; } return ledger; }
let queue = Promise.resolve();
function mutate(fn: (ledger: Ledger) => void): Promise<void> {
  const next = queue.then(() => { const ledger = rollover(read()); fn(ledger); mkdirSync(dirname(file), { recursive: true, mode: 0o700 }); writeFileSync(file, JSON.stringify(ledger, null, 2), { mode: 0o600 }); });
  queue = next.catch(() => undefined); return next;
}
export function getCreditBalance(): { dailyRemaining: number; weeklyRemaining: number; dailyLimit: number; weeklyLimit: number; resets: { dayUtc: string; weekUtc: string } } {
  const ledger = rollover(read()); const dailyLimit = Number(process.env.DAILY_CREDIT_LIMIT ?? 100); const weeklyLimit = Number(process.env.WEEKLY_CREDIT_LIMIT ?? 500);
  return { dailyRemaining: Math.max(0, dailyLimit-ledger.dailyUsed), weeklyRemaining: Math.max(0, weeklyLimit-ledger.weeklyUsed), dailyLimit, weeklyLimit, resets: { dayUtc: '00:00 UTC next day', weekUtc: 'Monday 00:00 UTC' } };
}
export async function chargeCredits(entry: { provider: string; model: string; task: string; credits: number }): Promise<void> {
  await mutate((ledger) => {
    const balance = getCreditBalance();
    if (entry.credits > balance.dailyRemaining || entry.credits > balance.weeklyRemaining) throw new Error('Internal credit limit reached.');
    ledger.dailyUsed += entry.credits; ledger.weeklyUsed += entry.credits;
    ledger.entries.push({ ...entry, at: new Date().toISOString() }); ledger.entries = ledger.entries.slice(-1000);
  });
}
