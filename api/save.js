// Saves a photo strip and returns a short id, so the shared link stays tiny.
// Storage: Vercel Blob (private store connected to this project).
//   halves/<id>.txt  – one person's 4 photos, waiting for the other half (deleted once finished)
//   final/<id>.txt   – the finished 8-photo strip data (opens the "together" link)
//   final/<id>.jpg   – the finished strip as one image (uploaded by /api/save-image)
import { put, del } from '@vercel/blob';
import { randomBytes } from 'node:crypto';

const tokenName = Object.keys(process.env).find(k => k === 'BLOB_READ_WRITE_TOKEN')
  || Object.keys(process.env).find(k => k.endsWith('READ_WRITE_TOKEN'));
const opts = tokenName ? { token: process.env[tokenName] } : {};
const ID = /^[A-Za-z0-9_-]{6,16}$/;

export const config = { api: { bodyParser: false } };

async function readBody(req, limit) {
  const chunks = [];
  let size = 0;
  for await (const c of req) {
    size += c.length;
    if (size > limit) throw new Error('too big');
    chunks.push(c);
  }
  return Buffer.concat(chunks).toString('utf8');
}

export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'POST only' });
  try {
    const body = await readBody(req, 4_000_000);
    // the body is the strip data in the same "key=value&..." form the long links use
    if (!/(^|&)a=/.test(body) || /[<>"'\s]/.test(body)) return res.status(400).json({ error: 'bad strip' });
    const final = /(^|&)b=/.test(body);
    const id = randomBytes(6).toString('base64url');
    await put(`${final ? 'final' : 'halves'}/${id}.txt`, body, {
      access: 'private', contentType: 'text/plain', addRandomSuffix: false, ...opts,
    });
    // once a strip is finished, its waiting half is no longer needed
    const half = String(req.query.half || '');
    if (final && ID.test(half)) await del(`halves/${half}.txt`, opts).catch(() => {});
    res.status(200).json({ id });
  } catch (e) {
    res.status(e.message === 'too big' ? 413 : 500).json({ error: 'could not save' });
  }
}
