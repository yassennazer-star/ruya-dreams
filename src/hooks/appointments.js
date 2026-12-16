import { db } from '../lib/db'
import { APPOINTMENTS, GROUP, REFUND_WINDOW_MINUTES } from '../constants'

/**
 * أدوات غرفة الموعد المباشر — كل شيء في مجموعة `appointments` المشتركة.
 * الموعد لا يُحذف أبداً: تُغيَّر حالته فقط (cancelled / refunded / closed).
 */

export function makeAppointmentId() {
  return 'apt-' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7)
}

/** ينشئ موعداً جديداً بحالة waiting ويضع رقمه وموقعه في الطابور. */
export async function createAppointment({
  userId,
  dreamer,
  dreamText,
  marital,
  type,
  price,
  currency,
  dreamId,
}) {
  let waitingCount = 0
  try {
    waitingCount = Number(await db.countShared(APPOINTMENTS, { status: 'waiting' })) || 0
  } catch {}

  const id = makeAppointmentId()
  const row = {
    userId: userId || '',
    dreamer: (dreamer || '').trim(),
    dreamText: (dreamText || '').trim(),
    marital: marital || '',
    type: type === 'message' ? 'message' : 'call',
    price: Number(price) || 0,
    currency: currency || '$',
    status: 'waiting',
    paymentStatus: 'unconfirmed',
    number: 1000 + waitingCount + 1,
    queue: waitingCount + 1,
    waitingSince: new Date().toISOString(),
    startedAt: '',
    closedAt: '',
    cancelledAt: '',
    refundPercent: 0,
    refundAmount: 0,
    refundStatus: '',
    summary: '',
    enteredBy: '',
    messages: [],
    dreamId: dreamId || '',
  }

  await db.insertShared(APPOINTMENTS, row, id, {
    groupId: GROUP,
    visibleTo: 'creator-and-admin',
    writableBy: 'members',
    writableFields: ['status', 'messages', 'summary', 'startedAt', 'closedAt', 'refundStatus', 'paymentStatus', 'type', 'enteredBy'],
  })

  return { id, ...row }
}

/** يدخل المفسر الغرفة: waiting → in_progress ويبدأ عدّاد المكالمة. */
export async function enterRoom(appt, byName) {
  const at = new Date().toISOString()
  await db.updateShared(
    APPOINTMENTS,
    appt.id,
    { status: 'in_progress', startedAt: at, enteredBy: byName || 'المفسر' },
    { groupId: GROUP },
  )
  return at
}

/** يرسل رسالة في الغرفة (شات كتابي داخل الموعد). */
export async function sendRoomMessage(appt, from, text) {
  const clean = String(text || '').trim()
  if (!clean) return null
  const msg = {
    id: 'm' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5),
    from: from === 'interpreter' ? 'interpreter' : 'user',
    text: clean.slice(0, 1200),
    at: new Date().toISOString(),
  }
  const messages = Array.isArray(appt.messages) ? appt.messages : []
  await db.updateShared(
    APPOINTMENTS,
    appt.id,
    { messages: [...messages, msg].slice(-200) },
    { groupId: GROUP },
  )
  return msg
}

/**
 * إلغاء الموعد — لا يُحذف:
 *  • قبل دخول المفسر        → استرجاع ١٠٠٪
 *  • بعد الدخول بأقل من دقيقتين → استرجاع ٥٠٪
 *  • بعد ذلك                → لا استرجاع
 * المبلغ المسجَّل هنا هو التزام على المفسر بإعادة التحويل (لا يوجد رصيد داخل التطبيق).
 */
export async function cancelAppointment(appt) {
  let percent = 0
  if (appt.status === 'waiting') percent = 100
  else if (appt.status === 'in_progress') {
    const mins = appt.startedAt
      ? (Date.now() - new Date(appt.startedAt).getTime()) / 60000
      : 0
    percent = mins < REFUND_WINDOW_MINUTES ? 50 : 0
  }

  const price = Number(appt.price) || 0
  const refundAmount = Math.round(price * percent) / 100

  await db.updateShared(
    APPOINTMENTS,
    appt.id,
    {
      status: percent > 0 ? 'refunded' : 'cancelled',
      cancelledAt: new Date().toISOString(),
      refundPercent: percent,
      refundAmount,
      refundStatus: percent > 0 ? 'pending' : '',
    },
    { groupId: GROUP },
  )

  return { percent, refundAmount }
}

/** يغلق المفسر الموعد ويكتب الملخص — المبلغ يصبح مكتملاً. */
export async function closeAppointment(appt, summary, byName) {
  const clean = String(summary || '').trim()
  await db.updateShared(
    APPOINTMENTS,
    appt.id,
    {
      status: 'closed',
      closedAt: new Date().toISOString(),
      summary: clean,
      closedBy: byName || 'المفسر',
    },
    { groupId: GROUP },
  )
}

/** يحوّل المستخدم موعده من مكالمة إلى رسالة مكتوبة. */
export async function switchToMessage(appt) {
  await db.updateShared(APPOINTMENTS, appt.id, { type: 'message' }, { groupId: GROUP })
}

/** يؤكد المفسر استلام الدفع النقدي/التحويل لهذا الموعد. */
export async function confirmAppointmentPayment(appt) {
  await db.updateShared(
    APPOINTMENTS,
    appt.id,
    { paymentStatus: 'paid', paidAt: new Date().toISOString() },
    { groupId: GROUP },
  )
}

/** يعطي المفسر إشارة «تم إرجاع المبلغ» بعد التحويل. */
export async function markRefunded(appt) {
  await db.updateShared(APPOINTMENTS, appt.id, { refundStatus: 'done' }, { groupId: GROUP })
}

export function waitLabel(fromIso) {
  if (!fromIso) return '٠:٠٠'
  const ms = Math.max(0, Date.now() - new Date(fromIso).getTime())
  const total = Math.floor(ms / 1000)
  const m = Math.floor(total / 60)
  const s = total % 60
  return `${m}:${String(s).padStart(2, '0')}`
}
