export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' })
  const key = process.env.GEMINI_API_KEY
  if (!key) return res.status(500).json({ error: 'GEMINI_API_KEY missing' })
  const { prompt, system, messages, json } = req.body || {}
  const contents = []
  if (Array.isArray(messages)) {
    for (const m of messages) contents.push({ role: m.role === 'assistant' ? 'model' : 'user', parts: [{ text: String(m.content || '') }] })
  } else {
    contents.push({ role: 'user', parts: [{ text: String(prompt || '') }] })
  }
  const body = { contents }
  if (system) body.systemInstruction = { parts: [{ text: String(system) }] }
  if (json) body.generationConfig = { responseMimeType: 'application/json' }
  const r = await fetch('https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'x-goog-api-key': key },
    body: JSON.stringify(body),
  })
  const data = await r.json().catch(() => ({}))
  if (!r.ok) return res.status(r.status).json({ error: data?.error?.message || 'Gemini error' })
  const text = data?.candidates?.[0]?.content?.parts?.map(p => p.text || '').join('') || ''
  let parsed = null
  if (json) { try { parsed = JSON.parse(text) } catch {} }
  return res.status(200).json({ text, images: [], json: parsed })
}
