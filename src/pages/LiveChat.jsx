import { useEffect, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { Link, useNavigate, useParams } from 'react-router-dom'
import {
  ArrowRight,
  Clock3,
  Loader2,
  Send,
  PhoneCall,
  X,
  CheckCheck,
  Ban,
  FileText,
  Wallet,
  ShieldCheck,
  Sparkles,
  Info,
} from 'lucide-react'
import { useLiveShared } from '../lib/useLive'
import { useSession } from '../hooks/useSession'
import {
  cancelAppointment,
  closeAppointment,
  confirmAppointmentPayment,
  enterRoom,
  markRefunded,
  sendRoomMessage,
  switchToMessage,
} from '../hooks/appointments'
import {
  APPOINTMENTS,
  APPT_STATUS,
  APPT_TYPE,
  EXPERT_NAME,
  REFUND_WINDOW_MINUTES,
  formatPrice,
  refundPercentFor,
} from '../constants'

function clock(iso) {
  if (!iso) return ''
  try {
    return new Date(iso).toLocaleTimeString('ar-EG-u-nu-latn', {
      hour: '2-digit',
      minute: '2-digit',
    })
  } catch {
    return String(iso).slice(11, 16)
  }
}

function elapsedLabel(fromIso, now) {
  if (!fromIso) return '0:00'
  const total = Math.max(0, Math.floor((now - new Date(fromIso).getTime()) / 1000))
  const m = Math.floor(total / 60)
  const s = total % 60
  return `${m}:${String(s).padStart(2, '0')}`
}

const STATUS_TONE = {
  waiting: 'bg-amber-400/10 border-amber-300/30 text-amber-200',
  in_progress: 'bg-[#a78bfa]/12 border-[#a78bfa]/35 text-[#c4b5fd]',
  closed: 'bg-emerald-400/10 border-emerald-300/30 text-emerald-200',
  cancelled: 'bg-red-400/10 border-red-300/25 text-red-200',
  refunded: 'bg-red-400/10 border-red-300/25 text-red-200',
}

export default function LiveChat() {
  const { id } = useParams()
  const navigate = useNavigate()
  const { user, isOwner } = useSession()
  const { data, loading, refetch } = useLiveShared(APPOINTMENTS, { order: '-waitingSince' })

  const [now, setNow] = useState(Date.now())
  const [text, setText] = useState('')
  const [busy, setBusy] = useState('')
  const [error, setError] = useState('')
  const [cancelOpen, setCancelOpen] = useState(false)
  const [closeOpen, setCloseOpen] = useState(false)
  const [summary, setSummary] = useState('')
  const [note, setNote] = useState('')

  const listRef = useRef(null)

  const appt = useMemo(() => (data || []).find((a) => a.id === id), [data, id])
  const messages = useMemo(
    () => (Array.isArray(appt?.messages) ? appt.messages : []),
    [appt],
  )

  useEffect(() => {
    if (!appt) return
    const t = setInterval(() => setNow(Date.now()), 1000)
    return () => clearInterval(t)
  }, [appt])

  useEffect(() => {
    if (listRef.current) listRef.current.scrollTop = listRef.current.scrollHeight
  }, [messages.length, appt?.id])

  useEffect(() => {
    if (appt?.status === 'closed' || appt?.cancelledAt) setCancelOpen(false)
  }, [appt?.status, appt?.cancelledAt])

  async function act(key, fn) {
    setBusy(key)
    setError('')
    try {
      await fn()
      await refetch()
    } catch (e) {
      setError(e?.say || 'تعذّر تنفيذ الإجراء. حاول مرة أخرى.')
    } finally {
      setBusy('')
    }
  }

  async function send() {
    if (!appt || !text.trim()) return
    const body = text
    setText('')
    try {
      await sendRoomMessage(appt, isOwner ? 'interpreter' : 'user', body)
      await refetch()
    } catch (e) {
      setText(body)
      setError(e?.say || 'تعذّر إرسال الرسالة.')
    }
  }

  async function requestCall() {
    if (!appt) return
    try {
      await sendRoomMessage(
        appt,
        isOwner ? 'interpreter' : 'user',
        isOwner ? '📞 المفسر يقترح مكالمة صوتية' : '📞 طلب مكالمة صوتية',
      )
      await refetch()
      setNote(
        isOwner
          ? 'أُرسل طلب المكالمة إلى الحالم داخل الغرفة.'
          : 'أُرسل طلبك إلى المفسر داخل الغرفة — سيتواصل معك لبدء المكالمة.',
      )
    } catch (e) {
      setError(e?.say || 'تعذّر إرسال طلب المكالمة.')
    }
  }

  if (loading && !appt) {
    return (
      <div className="h-full grid place-items-center night-bg">
        <Loader2 className="animate-spin text-primary/70" />
      </div>
    )
  }

  if (!appt) {
    return (
      <div className="h-full overflow-y-auto night-bg">
        <div className="max-w-lg mx-auto px-4 py-10">
          <div className="card p-8 text-center">
            <h3 className="font-display text-xl text-white/90">الموعد غير موجود</h3>
            <p className="text-white/45 text-[13px] mt-2 leading-relaxed">
              قد يكون الرابط قديماً أو غير مرتبط بحسابك الحالي.
            </p>
            <button
              onClick={() => navigate('/')}
              className="btn-gold mt-5 rounded-full px-6 min-h-[46px] font-bold text-[13px]"
            >
              العودة للرئيسية
            </button>
          </div>
        </div>
      </div>
    )
  }

  const state = appt.status
  const price = formatPrice(appt.price, appt.currency)
  const live = state === 'waiting' || state === 'in_progress'
  const canCancel = live && !isOwner
  const refundPercent = refundPercentFor(appt)
  const refundAmount = Math.round(((Number(appt.price) || 0) * refundPercent) / 100)

  return (
    <div className="h-full flex flex-col night-bg">
      {/* header */}
      <header className="shrink-0 pt-[env(safe-area-inset-top)] border-b border-primary/12 bg-[#080c1a]/90 backdrop-blur-xl">
        <div className="max-w-3xl mx-auto w-full px-3 md:px-6 py-2.5 flex items-center gap-3">
          <Link
            to={isOwner ? '/admin-7896' : '/dreams'}
            className="w-10 h-10 rounded-full bg-white/5 border border-white/10 grid place-items-center text-white/70 shrink-0"
            aria-label="رجوع"
          >
            <ArrowRight size={17} />
          </Link>
          <div className="min-w-0 flex-1">
            <p className="text-[13px] text-white/90 font-semibold truncate">
              غرفة الموعد المباشر — #{appt.number}
            </p>
            <p className="text-[11px] text-white/40 truncate">
              {APPT_TYPE[appt.type]} · {price}
              {appt.dreamer ? ` · ${appt.dreamer}` : ''}
            </p>
          </div>
          <span
            className={[
              'shrink-0 rounded-full border px-2.5 py-1 text-[10.5px]',
              STATUS_TONE[state] || 'bg-white/5 border-white/10 text-white/60',
            ].join(' ')}
          >
            {APPT_STATUS[state] || state}
          </span>
        </div>
      </header>

      {/* body */}
      <div ref={listRef} className="flex-1 min-h-0 overflow-y-auto">
        <div className="max-w-3xl mx-auto w-full px-3 md:px-6 py-4 space-y-4">
          {state === 'waiting' && (
            <section className="card p-5 text-center fade-up">
              <div className="w-14 h-14 mx-auto rounded-full bg-amber-400/10 border border-amber-300/25 grid place-items-center">
                <Clock3 size={24} className="text-amber-200" />
              </div>
              <h3 className="font-display text-xl text-white/95 mt-3">
                {isOwner ? 'موعد بانتظار دخولك' : 'تم حجز موعدك'}
              </h3>
              <p className="text-white/50 text-[12.5px] mt-1.5 leading-relaxed">
                {isOwner
                  ? `${appt.dreamer || 'حالم'} بانتظار دخول المفسر ${EXPERT_NAME} — اضغط «دخول الغرفة» لبدء الموعد.`
                  : `رقم الموعد #${appt.number} — بانتظار دخول المفسر ${EXPERT_NAME}`}
              </p>

              <div className="grid grid-cols-2 gap-2.5 mt-4">
                <div className="rounded-xl bg-white/[0.04] border border-white/10 px-3 py-2.5">
                  <p className="text-[10.5px] text-white/35">مدة الانتظار</p>
                  <p className="font-display text-xl text-white/90 tabular-nums mt-0.5" dir="ltr">
                    {elapsedLabel(appt.waitingSince, now)}
                  </p>
                </div>
                <div className="rounded-xl bg-white/[0.04] border border-white/10 px-3 py-2.5">
                  <p className="text-[10.5px] text-white/35">موقعك في الطابور</p>
                  <p className="font-display text-xl text-white/90 tabular-nums mt-0.5">
                    #{appt.queue || 1}
                  </p>
                </div>
              </div>

              <div className="mt-4 rounded-xl border border-white/10 bg-white/[0.03] p-3 text-right">
                <p className="text-[10.5px] text-white/35 mb-1">الحلم</p>
                <p className="text-[13px] text-white/80 leading-relaxed whitespace-pre-line">
                  {appt.dreamText}
                </p>
                <p className="text-[11px] text-white/35 mt-2">
                  {appt.marital || 'حالة غير محددة'}
                </p>
              </div>
              {appt.paymentStatus !== 'paid' && (
                <p className="mt-4 rounded-xl border border-amber-300/30 bg-amber-400/10 px-3.5 py-2.5 text-[12.5px] text-amber-200 leading-relaxed">
                  {isOwner
                    ? '⚠️ لم يتم تأكيد استلام الدفع بعد — اضغط «تأكيد استلام الدفع» أولاً، وبعدها تقدر تدخل الغرفة.'
                    : '⏳ بانتظار تأكيد استلام الدفع — سيبدأ موعدك فور تأكيد الدفع ودخول المفسر.'}
                </p>
              )}
              {isOwner && (
                <button
                  onClick={() => act('enter', () => enterRoom(appt, user?.displayName || 'المفسر'))}
                  disabled={busy === 'enter'}
                  className="btn-purple w-full rounded-2xl min-h-[52px] mt-4 flex items-center justify-center gap-2 font-bold text-[14px] disabled:opacity-60"
                >
                  {busy === 'enter' ? (
                    <Loader2 size={17} className="animate-spin" />
                  ) : (
                    <Sparkles size={17} />
                  )}
                  دخول الغرفة وبدء الموعد
                </button>
              )}

              {isOwner && appt.paymentStatus !== 'paid' && (
                <button
                  onClick={() => act('pay', () => confirmAppointmentPayment(appt))}
                  disabled={busy === 'pay'}
                  className="btn-ghost w-full rounded-2xl min-h-[44px] mt-2 flex items-center justify-center gap-2 text-[12.5px] disabled:opacity-60"
                >
                  <Wallet size={14} /> تأكيد استلام الدفع ({price})
                </button>
              )}
            </section>
          )}

          {state === 'in_progress' && (
            <div className="text-center">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-[#a78bfa]/12 border border-[#a78bfa]/30 text-[#c4b5fd] px-3 py-1 text-[10.5px]">
                <PhoneCall size={11} /> بدأ الموعد — {elapsedLabel(appt.startedAt, now)}
              </span>
            </div>
          )}

          {(state === 'closed' || appt.cancelledAt) && (
            <section className="card p-5 fade-up">
              <div className="flex items-center gap-2 text-[11px] text-white/40">
                <CheckCheck size={13} /> {APPT_STATUS[state] || state} · #{appt.number}
              </div>
              {state === 'closed' && (
                <>
                  <p className="text-[13px] text-white/75 leading-relaxed mt-2 whitespace-pre-line">
                    {appt.summary || 'أُغلق الموعد دون ملخص.'}
                  </p>
                  <p className="text-[11px] text-white/35 mt-2">
                    {appt.dreamer || 'حالم'} · {APPT_TYPE[appt.type]} · {price}
                  </p>
                </>
              )}
              {appt.cancelledAt && (
                <div className="mt-2 space-y-2">
                  <p className="text-[12.5px] text-white/70 leading-relaxed">
                    {appt.refundPercent > 0
                      ? `أُلغي الموعد — نسبة الاسترجاع ${appt.refundPercent}% بقيمة ${formatPrice(
                          Number(appt.refundAmount) || 0,
                          appt.currency,
                        )}.`
                      : 'أُلغي الموعد — مضت مهلة الاسترجاع، فلا يوجد مبلغ مسترجع.'}
                  </p>
                  {appt.refundPercent > 0 && (
                    <p className="text-[11.5px] leading-relaxed text-amber-200/80">
                      المبلغ يُعاد تحويلاً من المفسر إلى حسابك خلال ٢٤ ساعة — لا يوجد رصيد داخل
                      التطبيق. الحالة:{' '}
                      {appt.refundStatus === 'done' ? 'تم الإرجاع' : 'بانتظار الإرجاع'}.
                    </p>
                  )}
                  {isOwner && appt.refundPercent > 0 && appt.refundStatus !== 'done' && (
                    <button
                      onClick={() => act('refund', () => markRefunded(appt))}
                      disabled={busy === 'refund'}
                      className="btn-ghost w-full rounded-xl min-h-[40px] text-[12px] disabled:opacity-60"
                    >
                      تم إرجاع المبلغ للحالم
                    </button>
                  )}
                </div>
              )}
            </section>
          )}

          {/* messages */}
          {messages.length > 0 && (
            <section className="space-y-2 pb-2">
              {messages.map((m) => {
                const mine = isOwner ? m.from === 'interpreter' : m.from === 'user'
                return (
                  <div key={m.id} className={mine ? 'text-left' : 'text-right'}>
                    <div
                      className={[
                        'inline-block max-w-[85%] rounded-2xl px-3.5 py-2.5 text-[13.5px] leading-relaxed whitespace-pre-line',
                        mine
                          ? 'bg-primary/15 border border-primary/25 text-white/90'
                          : 'bg-white/[0.05] border border-white/10 text-white/85',
                      ].join(' ')}
                    >
                      {m.text}
                      <span className="block text-[10px] text-white/30 mt-1 tabular-nums">
                        {m.from === 'interpreter' ? `${EXPERT_NAME} · ` : ''}
                        {clock(m.at)}
                      </span>
                    </div>
                  </div>
                )
              })}
            </section>
          )}

          {note && (
            <p className="rounded-xl border border-[#a78bfa]/30 bg-[#a78bfa]/10 px-3.5 py-2.5 text-[12px] text-[#d9cdfd] leading-relaxed">
              {note}
            </p>
          )}
          {error && (
            <p className="rounded-xl border border-red-400/25 bg-red-500/10 px-3.5 py-2.5 text-[12px] text-red-200">
              {error}
            </p>
          )}
        </div>
      </div>

      {/* composer + actions */}
      <div className="shrink-0 border-t border-primary/12 bg-[#080c1a]/95 backdrop-blur-xl pb-[calc(env(safe-area-inset-bottom,0px)+0.5rem)]">
        <div className="max-w-3xl mx-auto w-full px-3 md:px-6 pt-2.5 space-y-2">
          {live && (
            <div className="flex items-end gap-2">
              <input
                value={text}
                onChange={(e) => setText(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') send()
                }}
                placeholder={isOwner ? 'اكتب ردك للحالم…' : 'اكتب رسالتك للمفسر…'}
                className="flex-1 min-w-0 bg-white/[0.05] border border-white/12 rounded-2xl px-3.5 min-h-[46px] text-[14px] text-white/90 outline-none focus:border-primary/50"
              />
              <button
                onClick={send}
                disabled={!text.trim()}
                className="btn-gold w-[46px] h-[46px] rounded-2xl grid place-items-center shrink-0 disabled:opacity-50"
                aria-label="إرسال"
              >
                <Send size={17} />
              </button>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            <button
              onClick={requestCall}
              disabled={!live}
              className="rounded-2xl min-h-[44px] flex items-center justify-center gap-2 text-[12.5px] border border-white/12 bg-white/[0.04] text-white/75 hover:bg-white/10 transition-colors disabled:opacity-45"
            >
              <PhoneCall size={14} /> طلب مكالمة صوتية
            </button>

            {isOwner ? (
              live && (
                <button
                  onClick={() => setCloseOpen(true)}
                  className="rounded-2xl min-h-[44px] flex items-center justify-center gap-2 text-[12.5px] font-bold btn-purple"
                >
                  <CheckCheck size={14} /> إنهاء الموعد وإغلاق
                </button>
              )
            ) : live ? (
              <button
                onClick={() => navigate('/dreams')}
                className="card-soft rounded-2xl min-h-[44px] flex items-center justify-center gap-2 text-[12.5px] text-white/70 hover:bg-white/[0.07] transition-colors"
              >
                <FileText size={14} /> سجل أحلامي
              </button>
            ) : (
              <button
                onClick={() => navigate('/')}
                className="btn-gold rounded-2xl min-h-[44px] flex items-center justify-center gap-2 text-[12.5px] font-bold"
              >
                <FileText size={14} /> اكتب حلماً جديداً
              </button>
            )}
          </div>

          {live && !isOwner && (
            <div className="grid grid-cols-2 gap-2">
              <button
                onClick={() =>
                  act('switch', async () => {
                    await switchToMessage(appt)
                    setNote('حُوّل موعدك إلى رسالة تفسير مكتوبة — يكتبها المفسر ويصلك إشعار.')
                  })
                }
                disabled={busy === 'switch' || appt.type === 'message'}
                className="rounded-xl min-h-[40px] text-[11.5px] border border-white/10 text-white/60 hover:bg-white/[0.06] transition-colors disabled:opacity-45"
              >
                {appt.type === 'message' ? 'موعدك رسالة مكتوبة' : 'تحويل لرسالة مكتوبة'}
              </button>
              <button
                onClick={() => setCancelOpen(true)}
                disabled={!canCancel}
                className="rounded-xl min-h-[40px] text-[11.5px] border border-red-400/25 text-red-200/85 hover:bg-red-500/10 transition-colors disabled:opacity-40"
              >
                <span className="inline-flex items-center gap-1.5">
                  <Ban size={12} /> إلغاء الموعد
                </span>
              </button>
            </div>
          )}

          <p className="text-[10.5px] text-white/25 leading-relaxed text-center pb-1">
            المحادثة داخل الغرفة كتابية. طلب المكالمة يُرسل إشعاراً للمفسر داخل الغرفة فيتواصل
            معك هاتفياً. المبلغ يُحوَّل مباشرة إلى المفسر ولا يحتفظ التطبيق بأي رصيد.
          </p>
        </div>
      </div>

      {/* cancel modal */}
      {cancelOpen &&
        createPortal(
          <div
            className="fixed inset-0 z-40 bg-black/65 backdrop-blur-sm flex items-end md:items-center justify-center"
            style={{ height: 'var(--visual-height, 100dvh)' }}
          >
            <div
              className="w-full max-w-md bg-[#0e1428] border border-primary/20 rounded-t-3xl md:rounded-3xl p-5 overflow-y-auto pb-[calc(env(safe-area-inset-bottom,0px)+1.25rem)]"
              style={{ maxHeight: 'calc(var(--visual-height, 100dvh) - 1.5rem)' }}
            >
              <div className="flex items-start justify-between gap-3">
                <h3 className="font-display text-lg text-white/95">إلغاء الموعد</h3>
                <button
                  onClick={() => setCancelOpen(false)}
                  className="w-9 h-9 rounded-full bg-white/5 grid place-items-center text-white/60"
                  aria-label="إغلاق"
                >
                  <X size={16} />
                </button>
              </div>
              <p className="text-[12.5px] text-white/60 leading-relaxed mt-2">
                {refundPercent === 100
                  ? 'لم يدخل المفسر الغرفة بعد — يُلغى الموعد ويُسترجع ١٠٠٪ من المبلغ.'
                  : refundPercent === 50
                  ? `دخل المفسر قبل أقل من ${REFUND_WINDOW_MINUTES} دقيقة — يُسترجع ٥٠٪ من المبلغ.`
                  : `مضت مهلة الاسترجاع (${REFUND_WINDOW_MINUTES} دقائق من دخول المفسر) — لا يمكن الاسترجاع.`}
              </p>
              <div className="mt-3 rounded-xl bg-white/[0.04] border border-white/10 px-3.5 py-3 flex items-center justify-between">
                <span className="text-[11px] text-white/40">المبلغ المسترجع</span>
                <span className="text-primary tabular-nums text-[14px]">
                  {formatPrice(refundAmount, appt.currency)} ({refundPercent}%)
                </span>
              </div>
              <p className="mt-2 text-[11px] text-white/30 leading-relaxed flex items-start gap-1.5">
                <Info size={12} className="mt-0.5 shrink-0" />
                يُعاد المبلغ تحويلاً من المفسر إلى حسابك خلال ٢٤ ساعة، ويبقى الموعد الملغى في
                سجلك. لا يوجد رصيد داخل التطبيق.
              </p>
              <button
                onClick={() =>
                  act('cancel', async () => {
                    await cancelAppointment(appt)
                    setCancelOpen(false)
                  })
                }
                disabled={busy === 'cancel'}
                className="mt-3 w-full rounded-2xl min-h-[48px] bg-red-500/15 border border-red-400/35 text-red-100 font-bold text-[13.5px] flex items-center justify-center gap-2 disabled:opacity-60"
              >
                {busy === 'cancel' ? <Loader2 size={16} className="animate-spin" /> : <Ban size={16} />}
                تأكيد الإلغاء
              </button>
              <button
                onClick={() => setCancelOpen(false)}
                className="mt-2 w-full rounded-2xl min-h-[44px] text-[12.5px] text-white/55"
              >
                تراجع
              </button>
            </div>
          </div>,
          document.getElementById('app-shell') || document.body,
        )}

      {/* close modal (interpreter) */}
      {closeOpen &&
        createPortal(
          <div
            className="fixed inset-0 z-40 bg-black/65 backdrop-blur-sm flex items-end md:items-center justify-center"
            style={{ height: 'var(--visual-height, 100dvh)' }}
          >
            <div
              className="w-full max-w-md bg-[#0e1428] border border-primary/20 rounded-t-3xl md:rounded-3xl p-5 overflow-y-auto pb-[calc(env(safe-area-inset-bottom,0px)+1.25rem)]"
              style={{ maxHeight: 'calc(var(--visual-height, 100dvh) - 1.5rem)' }}
            >
              <div className="flex items-start justify-between gap-3">
                <h3 className="font-display text-lg text-white/95">ملخص التفسير وإغلاق الموعد</h3>
                <button
                  onClick={() => setCloseOpen(false)}
                  className="w-9 h-9 rounded-full bg-white/5 grid place-items-center text-white/60"
                  aria-label="إغلاق"
                >
                  <X size={16} />
                </button>
              </div>
              <textarea
                value={summary}
                onChange={(e) => setSummary(e.target.value)}
                rows={5}
                placeholder="اكتب ملخصاً سريعاً للتفسير…"
                className="w-full mt-3 resize-none bg-white/[0.04] border border-white/10 rounded-2xl p-3.5 text-[14px] leading-relaxed text-white/90 outline-none focus:border-primary/50"
              />
              <p className="mt-2 text-[11px] text-white/35 leading-relaxed">
                بعد الإغلاق النهائي يصبح مبلغ الموعد ({price}) مكتملاً في سجل الأرباح.
              </p>
              <button
                onClick={() =>
                  act('close', async () => {
                    await closeAppointment(appt, summary, user?.displayName || 'المفسر')
                    setCloseOpen(false)
                  })
                }
                disabled={busy === 'close'}
                className="btn-gold w-full mt-3 rounded-2xl min-h-[50px] font-bold flex items-center justify-center gap-2 disabled:opacity-60"
              >
                {busy === 'close' ? (
                  <Loader2 size={17} className="animate-spin" />
                ) : (
                  <ShieldCheck size={17} />
                )}
                إغلاق نهائي
              </button>
            </div>
          </div>,
          document.getElementById('app-shell') || document.body,
        )}
    </div>
  )
}
