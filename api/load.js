// Returns a saved strip by its short id (finished strips first, then waiting halves).
import { get } from '@vercel/blob';

const tokenName = Object.keys(process.env).find(k => k === 'BLOB_READ_WRITE_TOKEN')
  || Object.keys(process.env).find(k => k.endsWith('READ_WRITE_TOKEN'));
const opts = tokenName ? { token: process.env[tokenName] } : {};

export default async function handler(req, res) {
  const id = String(req.query.s || '');
  if (!/^[A-Za-z0-9_-]{6,16}$/.test(id)) return res.status(400).send('bad id');
  for (const folder of ['final', 'halves', 'strips']) {
    try {
      const r = await get(`${folder}/${id}.txt`, { access: 'private', ...opts });
      if (!r || r.statusCode !== 200) continue;
      const text = await new Response(r.stream).text();
      res.setHeader('Cache-Control', folder === 'final' ? 'public, max-age=31536000, immutable' : 'no-store');
      res.setHeader('Content-Type', 'text/plain; charset=utf-8');
      return res.status(200).send(text);
    } catch { /* try the next folder */ }
  }
  res.status(404).send('not found');
}
