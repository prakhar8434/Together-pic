// Returns a saved strip by its short id.
import { get } from '@vercel/blob';
// Vercel may name the key BLOB_READ_WRITE_TOKEN or <PREFIX>_READ_WRITE_TOKEN, depending on how the store was connected
const tokenName = Object.keys(process.env).find(k => k === 'BLOB_READ_WRITE_TOKEN')
  || Object.keys(process.env).find(k => k.endsWith('READ_WRITE_TOKEN'));
const token = tokenName ? process.env[tokenName] : undefined;

export default async function handler(req, res) {
  const id = String(req.query.s || '');
  if (!/^[A-Za-z0-9_-]{6,16}$/.test(id)) return res.status(400).send('bad id');
  try {
    const r = await get(`strips/${id}.txt`, { access: 'private', ...(token && { token }) });
    if (!r || r.statusCode !== 200) return res.status(404).send('not found');
    const text = await new Response(r.stream).text();
    res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
    res.setHeader('Content-Type', 'text/plain; charset=utf-8');
    res.status(200).send(text);
  } catch {
    res.status(404).send('not found');
  }
}
