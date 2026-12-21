// ── رصيد المشاهدة: إعلان واحد مكافأة = تفسير واحد ──
// بعد انتهاء الإعلان نُصدر «رصيد مشاهدة» واحداً، ويُستهلك مرة واحدة فقط.
// يُحذف الرصيد من المخزن قبل بدء التفسير، فلا يمكن استخدامه مرتين
// ولا نقله إلى حلم آخر.

// وضع الاختبار: للنسخة التجريبية على GitHub / PWABuilder
// true = التفسير يفتح بدون إعلان - للمختبرين
// false = التفسير يحتاج إعلان - للنسخة الرسمية على Play
const IS_TEST_VERSION = true;

const CREDIT_KEY = 'ruya_ad_credit_v1'
const SPENT_KEY = 'ruya_ad_spent_v1'

// نسخة في الذاكرة تعمل حتى لو مُنع التخزين في المتصفح
let memoryCredit = null
let memorySpent = []

function safeGet(key) {
  try {
    return sessionStorage.getItem(key)
  } catch {
    return null
  }
}

function safeSet(key, value) {
  try {
    sessionStorage.setItem(key, value)
  } catch {}
}

function safeRemove(key) {
  try {
    sessionStorage.removeItem(key)
  } catch {}
}

/** بصمة الحلم: تربط المشاهدة بحلم واحد بعينه. */
export function dreamFingerprint(text) {
  const s = String(text || '').trim()
  let h = 5381
  for (let i = 0; i < s.length; i += 1) h = ((h << 5) + h + s.charCodeAt(i)) | 0
  return `${h}:${s.length}`
}

function readSpent() {
  const raw = safeGet(SPENT_KEY)
  if (raw) {
    try {
      const arr = JSON.parse(raw)
      if (Array.isArray(arr)) return arr
    } catch {}
  }
  return memorySpent
}

function writeSpent(list) {
  memorySpent = list
  safeSet(SPENT_KEY, JSON.stringify(list))
}

function readCredit() {
  const raw = safeGet(CREDIT_KEY)
  if (raw) {
    try {
      const obj = JSON.parse(raw)
      if (obj && obj.id) return obj
    } catch {}
  }
  return memoryCredit
}

function writeCredit(obj) {
  memoryCredit = obj
  if (obj) safeSet(CREDIT_KEY, JSON.stringify(obj))
  else safeRemove(CREDIT_KEY)
}

/** يُمنح بعد مشاهدة إعلان مكافأة كاملة. */
export function issueAdCredit(dreamText) {
  const credit = {
    id: `c${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`,
    fp: dreamFingerprint(dreamText),
    at: Date.now(),
  }
  writeCredit(credit)
  return credit.id
}

/**
 * يستهلك الرصيد لصالح هذا الحلم بالذات — مرة واحدة لا أكثر.
 * يعيد true فقط إذا كانت هناك مشاهدة صالحة وغير مستعملة.
 */
export function consumeAdCredit(dreamText) {
  // بالنسخة التجريبية: افتح التفسير دغري بدون إعلان
  if (IS_TEST_VERSION) return true

  const credit = readCredit()
  if (!credit) return false

  // يُحذف أولاً: أي محاولة ثانية لن تجد شيئاً حتى لو تكرّر النقر أو حُدّثت الصفحة
  writeCredit(null)

  const spent = readSpent()
  if (spent.includes(credit.id)) return false
  if (credit.fp !== dreamFingerprint(dreamText)) return false
  if (Date.now() - Number(credit.at || 0) > 30 * 60 * 1000) return false

  writeSpent([...spent, credit.id].slice(-40))
  return true
}

/** هل توجد مشاهدة صالحة لهذا الحلم الآن؟ (للعرض فقط) */
export function hasAdCredit(dreamText) {
  // بالنسخة التجريبية: اعتبر انو في رصيد دائماً
  if (IS_TEST_VERSION) return true
  const credit = readCredit()
  if (!credit) return false
  return credit.fp === dreamFingerprint(dreamText) && !readSpent().includes(credit.id)
}

/** يُلغي الرصيد المعلّق (يُستخدم عند فشل التفسير قبل تقديمه). */
export function dropAdCredit() {
  writeCredit(null)
}
