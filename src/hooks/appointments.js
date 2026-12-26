import { db } from '../lib/db'
import { APPOINTMENTS, EARNINGS, GROUP, REFUND_WINDOW_MINUTES } from '../constants'

export function makeAppointmentId() {
  return 'apt-' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7)
}

function payError() {
  const e = new Error('PAYMENT_NOT_CONFIRMED')
  e.say = 'لا يمكن بدء الموعد قبل تأكيد استلام الدفع.'
  return e
}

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
    id,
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

  await db.insertShared(APPOINTMENTS, row)
  return { ...row }
}

export async function enterRoom(appt, byName) {
  if (appt.paymentStatus !== 'paid') throw payError()
  const at = new Date().toISOString()
  await db.updateShared(
    APPOINTMENTS,
    appt.id,
    { status: 'in_progress', startedAt: at, enteredBy: byName || 'المفسر' },
    { groupId: GROUP },
  )
  return at
}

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

export async function cancelAppointment(appt) {
  let percent = 0
  if (appt.paymentStatus === 'paid') {
    if (appt.status === 'waiting') percent = 100
    else if (appt.status === 'in_progress') {
      const mins = appt.startedAt
        ? (Date.now() - new Date(appt.startedAt).getTime()) / 60000
        : 0
      percent = mins < REFUND_WINDOW_MINUTES ? 50 : 0
    }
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

export async function closeAppointment(appt, summary, byName) {
  if (appt.paymentStatus !== 'paid') throw payError()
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

export async function switchToMessage(appt) {
  await db.updateShared(APPOINTMENTS, appt.id, { type: 'message' }, { groupId: GROUP })
}

export async function confirmAppointmentPayment(appt) {
  if (appt.paymentStatus === 'paid') return
  await db.updateShared(
    APPOINTMENTS,
    appt.id,
    { paymentStatus: 'paid', paidAt: new Date().toISOString() },
    { groupId: GROUP },
  )
  await db.insertShared(EARNINGS, {
    type: 'iban',
    amount: Math.round((Number(appt.price) || 0) * 0.95 * 100) / 100,
    currency: 'USD',
    dreamer: appt.dreamer || 'حالم',
    appointmentId: appt.id,
    note: 'موعد مباشر #' + (appt.number || ''),
    at: new Date().toISOString(),
  })
}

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
