// Saves a photo strip and returns a short id, so the shared link stays tiny.
// Storage: Vercel Blob (free tier). Needs BLOB_READ_WRITE_TOKEN, which Vercel adds
// automatically when a Blob store is connected to this project.
import { put } from '@vercel/blob';
import { randomBytes } from 'node:crypto';
// Vercel may name the key BLOB_READ_WRITE_TOKEN or <PREFIX>_READ_WRITE_TOKEN, depending on how the store was connected
const tokenName = Object.keys(process.env).find(k => k === 'BLOB_READ_WRITE_TOKEN')
  || Object.keys(process.env).find(k => k.endsWith('READ_WRITE_TOKEN'));
const token = tokenName ? process.env[tokenName] : undefined;

export const config = { api: { bodyParser: false } };

async function readBody(req) {
  const chunks = [];
  let size = 0;
  for await (const c of req) {
    size += c.length;
    if (size > 400_000) throw new Error('too big');
    chunks.push(c);
  }
  return Buffer.concat(chunks).toString('utf8');
}

export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'POST only' });
  try {
    const body = await readBody(req);
    // the body is the strip data in the same "#key=value&..." form the long links use
    if (!/(^|&)a=/.test(body) || /[<>"'\s]/.test(body)) return res.status(400).json({ error: 'bad strip' });
    const id = randomBytes(6).toString('base64url');
    await put(`strips/${id}.txt`, body, {
      access: 'private', contentType: 'text/plain', addRandomSuffix: false, cacheControlMaxAge: 31536000, ...(token && { token }),
    });
    res.status(200).json({ id });
  } catch (e) {
    res.status(e.message === 'too big' ? 413 : 500).json({ error: 'could not save', detail: String(e.message).slice(0, 200), tokenName: tokenName || null, storageVars: Object.keys(process.env).filter(k => /BLOB|STORE|TOKEN/.test(k) && !/VERCEL_OIDC/.test(k)) });
  }
}
