import { createCipheriv, createDecipheriv, randomBytes, scryptSync } from 'node:crypto';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';

type SavedKeys = Partial<Record<'gemini' | 'openai' | 'glm', { iv: string; tag: string; data: string }>>;
const path = resolve(process.env.CREDENTIAL_STORE_PATH ?? './data/provider-credentials.enc');
function encryptionKey(): Buffer {
  const master = process.env.API_MASTER_KEY;
  if (!master || master.length < 32) throw new Error('Configure API_MASTER_KEY (at least 32 characters) before saving a provider credential.');
  return scryptSync(master, 'cinematic-studio-provider-credentials-v1', 32);
}
function readStore(): SavedKeys {
  try { const raw = JSON.parse(readFileSync(path, 'utf8')) as SavedKeys; return raw; }
  catch { return {}; }
}
function writeStore(data: SavedKeys): void { mkdirSync(dirname(path), { recursive: true, mode: 0o700 }); writeFileSync(path, JSON.stringify(data), { mode: 0o600 }); }
export function saveCredential(provider: keyof SavedKeys, secret: string): void {
  const iv = randomBytes(12); const cipher = createCipheriv('aes-256-gcm', encryptionKey(), iv);
  const ciphertext = Buffer.concat([cipher.update(secret, 'utf8'), cipher.final()]);
  const store = readStore(); store[provider] = { iv: iv.toString('base64'), tag: cipher.getAuthTag().toString('base64'), data: ciphertext.toString('base64') }; writeStore(store);
}
export function getCredential(provider: keyof SavedKeys): string | undefined {
  const item = readStore()[provider];
  if (!item) return undefined;
  try { const decipher = createDecipheriv('aes-256-gcm', encryptionKey(), Buffer.from(item.iv, 'base64')); decipher.setAuthTag(Buffer.from(item.tag, 'base64')); return Buffer.concat([decipher.update(Buffer.from(item.data, 'base64')), decipher.final()]).toString('utf8'); }
  catch { throw new Error('Stored provider credential cannot be decrypted. Check API_MASTER_KEY or remove and re-add the credential.'); }
}
export function removeCredential(provider: keyof SavedKeys): void { const store = readStore(); delete store[provider]; writeStore(store); }
