/**
 * Optional Vercel Serverless proxy for Text Translator.
 * Configure LIBRETRANSLATE_URL (and optional LIBRETRANSLATE_API_KEY) server-side to enable full-text translation.
 */
export default async function handler(req: { method?: string; body?: { text?: string; source?: string; target?: string } }, res: { status: (code: number) => { json: (body: unknown) => void } }) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed. Use POST.' });
  }

  const baseUrl = process.env.LIBRETRANSLATE_URL;
  if (!baseUrl) {
    return res.status(503).json({
      error: 'No translation server configured (LIBRETRANSLATE_URL). Verified 18-language offline phrasebook remains available.',
    });
  }

  const { text, source = 'auto', target = 'en' } = req.body ?? {};
  if (!text || typeof text !== 'string') {
    return res.status(400).json({ error: 'Provide non-empty text to translate.' });
  }

  try {
    const response = await fetch(`${baseUrl.replace(/\/$/, '')}/translate`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        q: text.slice(0, 10000),
        source,
        target,
        format: 'text',
        api_key: process.env.LIBRETRANSLATE_API_KEY || undefined,
      }),
    });
    if (!response.ok) {
      return res.status(response.status).json({ error: `Translation provider returned HTTP ${response.status}` });
    }
    const data = (await response.json()) as { translatedText?: string };
    return res.status(200).json({ translatedText: data.translatedText ?? '' });
  } catch (err) {
    return res.status(502).json({ error: err instanceof Error ? err.message : 'Translation provider error' });
  }
}
