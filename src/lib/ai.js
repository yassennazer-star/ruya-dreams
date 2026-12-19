async function callAi(body) {
  const res = await fetch('/api/ai', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  })
  const data = await res.json().catch(() => ({}))
  if (!res.ok) throw new Error(data.error || 'AI request failed')
  return data
}

export const ai = {
  async run(prompt, options = {}) {
    return callAi({ prompt, ...options })
  },
  async stream(prompt, options = {}) {
    const data = await callAi({ prompt, ...options })
    const bytes = new TextEncoder().encode(data.text || '')
    return new ReadableStream({
      start(controller) {
        if (bytes.length) controller.enqueue(bytes)
        controller.close()
      },
    })
  },
  async chat({ system, messages } = {}) {
    return callAi({ system, messages })
  },
}
