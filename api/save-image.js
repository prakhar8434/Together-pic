// Stores the finished strip as one JPG next to its data: final/<id>.jpg
import { put, head } from '@vercel/blob';

const tokenName = Object.keys(process.env).find(k => k === 'BLOB_READ_WRITE_TOKEN')
  || Object.keys(process.env).find(k => k.endsWith('READ_WRITE_TOKEN'));
const opts = tokenName ? { token: process.env[tokenName] } : {};

export const config = { api: { bodyParser: false } };

export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'POST only' });
  const id = String(req.query.id || '');
  if (!/^[A-Za-z0-9_-]{6,16}$/.test(id)) return res.status(400).json({ error: 'bad id' });
  try {
    // only accept an image for a strip that really exists and is finished
    await head(`final/${id}.txt`, opts);
    const chunks = [];
    let size = 0;
    for await (const c of req) {
      size += c.length;
      if (size > 4_000_000) return res.status(413).json({ error: 'too big' });
      chunks.push(c);
    }
    const buf = Buffer.concat(chunks);
    if (buf[0] !== 0xff || buf[1] !== 0xd8) return res.status(400).json({ error: 'not a jpg' });
    await put(`final/${id}.jpg`, buf, {
      access: 'private', contentType: 'image/jpeg', addRandomSuffix: false, allowOverwrite: true, ...opts,
    });
    res.status(200).json({ ok: true });
  } catch {
    res.status(500).json({ error: 'could not save image' });
  }
}
