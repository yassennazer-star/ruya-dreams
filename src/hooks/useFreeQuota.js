import { db } from '../lib/db'
import { DREAMS, FREE_KEY, FREE_WINDOW_HOURS } from '../constants'

const localKey = (uid) => `${FREE_KEY}:${uid || 'guest'}`

/** آخر تفسير مجاني على هذا الجهاز (ISO أو '') */
function readLocal(uid) {
  try {
    return localStorage.getItem(localKey(uid)) || ''
  } catch {
    return ''
  }
}

function writeLocal(uid, iso) {
  try {
    localStorage.setItem(localKey(uid), iso)
  } catch {}
}

const WINDOW_MS = FREE_WINDOW_HOURS * 60 * 60 * 1000

/**
 * هل يملك المستخدم تفسيراً مجانياً الآن؟
 * يعتمد على آخر تفسير مجاني على هذا الجهاز، وعلى أحدث حلم فسّره بالذكاء
 * الاصطناعي في حسابه (ليعمل الحد على كل أجهزته).
 */
export async function checkFreeQuota(uid) {
  let last = readLocal(uid)
  if (uid) {
    try {
      const rows = await db.select(
        DREAMS,
        { kind: 'ai', userId: uid },
        { order: '-submittedAt', limit: 1 },
      )
      const row = Array.isArray(rows) && rows[0]
      const at = row?.submittedAt || row?.createdAt || ''
      if (at && (!last || new Date(at) > new Date(last))) last = at
    } catch {}
  }

  if (!last) return { allowed: true, nextAt: '' }
  const usedAt = new Date(last).getTime()
  if (!Number.isFinite(usedAt)) return { allowed: true, nextAt: '' }
  const nextAt = usedAt + WINDOW_MS
  if (Date.now() >= nextAt) return { allowed: true, nextAt: '' }
  return { allowed: false, nextAt: new Date(nextAt).toISOString() }
}

/** يُسجّل استهلاك التفسير المجاني الآن. */
export function markFreeUsed(uid) {
  writeLocal(uid, new Date().toISOString())
}

export function formatRemaining(nextAt) {
  if (!nextAt) return ''
  const ms = new Date(nextAt).getTime() - Date.now()
  if (!Number.isFinite(ms) || ms <= 0) return ''
  const h = Math.floor(ms / 3600000)
  const m = Math.floor((ms % 3600000) / 60000)
  if (h >= 1) return `${h} ساعة${m ? ` و${m} دقيقة` : ''}`
  return `${Math.max(1, m)} دقيقة`
}
