import { DRAFT_KEY } from '../constants'

/** The dream the person is currently working on (kept on this device). */
export function readDraft() {
  try {
    const raw = localStorage.getItem(DRAFT_KEY)
    if (!raw) return null
    const d = JSON.parse(raw)
    if (!d || typeof d.text !== 'string' || d.text.trim().length < 8) return null
    const out = { text: d.text, marital: d.marital || '', at: d.at || '' }
    if (d.pkg) out.pkg = d.pkg
    if (d.name) out.name = d.name
    return out
  } catch {
    return null
  }
}

export function writeDraft(draft) {
  try {
    localStorage.setItem(DRAFT_KEY, JSON.stringify({ ...draft, at: new Date().toISOString() }))
  } catch {}
}

export function patchDraft(patch) {
  const cur = readDraft() || { text: '', marital: '' }
  writeDraft({ ...cur, ...patch })
}

export function clearDraft() {
  try {
    localStorage.removeItem(DRAFT_KEY)
  } catch {}
}
