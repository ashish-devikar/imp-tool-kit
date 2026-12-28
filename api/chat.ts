/**
 * Optional Vercel Serverless proxy for AI Chat Assistant.
 * ZERO API keys are hardcoded or bundled into the frontend.
 * Configure OPENAI_API_KEY (or GEMINI_API_KEY) in Vercel Environment Variables to enable.
 */
export default async function handler(req: { method?: string; body?: { messages?: Array<{ role: string; content: string }> } }, res: { status: (code: number) => { json: (body: unknown) => void } }) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed. Use POST.' });
  }

  const openaiKey = process.env.OPENAI_API_KEY;
  if (!openaiKey) {
    return res.status(503).json({
      error: 'No server-side AI provider key configured (OPENAI_API_KEY). Local Helper Mode remains available without any key.',
    });
  }

  const messages = req.body?.messages;
  if (!Array.isArray(messages) || messages.length === 0) {
    return res.status(400).json({ error: 'Request must include a non-empty messages array.' });
  }

  try {
    const response = await fetch('https://api.openai.com/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${openaiKey}`,
      },
      body: JSON.stringify({
        model: process.env.OPENAI_MODEL || 'gpt-4o-mini',
        messages: messages.slice(-20),
      }),
    });

    if (!response.ok) {
      return res.status(response.status).json({ error: `Upstream AI provider returned HTTP ${response.status}` });
    }
    const data = (await response.json()) as { choices?: Array<{ message?: { content?: string } }> };
    return res.status(200).json({ reply: data.choices?.[0]?.message?.content ?? '' });
  } catch (err) {
    return res.status(502).json({ error: err instanceof Error ? err.message : 'Upstream provider error' });
  }
}
