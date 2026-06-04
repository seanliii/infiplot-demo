// Vercel Serverless Function — AISA proxy
// Keeps the API key server-side, solves browser CORS.
export default async function handler(req, res) {
  // Allow same-origin + simple cross-origin for safety
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

  if (req.method === 'OPTIONS') {
    return res.status(204).end();
  }
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const API_KEY = process.env.AISA_API_KEY;
  if (!API_KEY) {
    return res.status(500).json({ error: 'Server not configured (missing AISA_API_KEY)' });
  }

  try {
    const { messages, temperature, max_tokens, model } = req.body || {};
    if (!Array.isArray(messages) || messages.length === 0) {
      return res.status(400).json({ error: 'messages required' });
    }

    const upstream = await fetch('https://api.aisa.one/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Authorization': 'Bearer ' + API_KEY,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model: model || 'gpt-4.1-mini',
        messages,
        temperature: typeof temperature === 'number' ? temperature : 0.85,
        max_tokens: typeof max_tokens === 'number' ? max_tokens : 600,
      }),
    });

    if (!upstream.ok) {
      const text = await upstream.text();
      return res.status(upstream.status).json({ error: 'Upstream error', detail: text.slice(0, 500) });
    }

    const data = await upstream.json();
    return res.status(200).json(data);
  } catch (err) {
    return res.status(500).json({ error: 'Proxy failure', detail: String(err).slice(0, 300) });
  }
}
