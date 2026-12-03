// Returns a saved strip by its short id.
import { head } from '@vercel/blob';

export default async function handler(req, res) {
  const id = String(req.query.s || '');
  if (!/^[A-Za-z0-9_-]{6,16}$/.test(id)) return res.status(400).send('bad id');
  try {
    const meta = await head(`strips/${id}.txt`);
    const r = await fetch(meta.url);
    if (!r.ok) return res.status(404).send('not found');
    res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
    res.setHeader('Content-Type', 'text/plain; charset=utf-8');
    res.status(200).send(await r.text());
  } catch {
    res.status(404).send('not found');
  }
}
