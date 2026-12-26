import { useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  BellRing,
  BellOff,
  Clock3,
  Loader2,
  MessageSquare,
  Phone,
  Wallet,
  TrendingUp,
  CheckCheck,
  Ban,
  ShieldCheck,
  Inbox,
} from 'lucide-react'
import { useLiveShared } from '../lib/useLive'
import { APPOINTMENTS, APPT_STATUS, APPT_TYPE, formatPrice } from '../constants'

const SOUND_KEY = 'ruya_live_sound'

function waitMinutes(iso) {
  if (!iso) return 0
  return Math.max(0, Math.floor((Date.now() - new Date(iso).getTime()) / 60000))
}

function beep() {
  try {
    const Ctx = window.AudioContext || window.webkitAudioContext
    if (!Ctx) return
    const ctx = new Ctx()
    const now = ctx.currentTime
    ;[0, 0.18, 0.36].forEach((t, i) => {
      const osc = ctx.createOscillator()
      const gain = ctx.createGain()
      osc.type = 'sine'
      osc.frequency.value = i === 2 ? 1180 : 880
      gain.gain.setValueAtTime(0.0001, now + t)
      gain.gain.exponentialRampToValueAtTime(0.22, now + t + 0.02)
      gain.gain.exponentialRampToValueAtTime(0.0001, now + t + 0.14)
      osc.connect(gain)
      gain.connect(ctx.destination)
      osc.start(now + t)
      osc.stop(now + t + 0.16)
    })
    setTimeout(() => {
      try {
        ctx.close()
      } catch {}
    }, 900)
  } catch {}
}

export default function LivePanel({ onToast }) {
  const navigate = useNavigate()
  const { data, loading } = useLiveShared(APPOINTMENTS, { order: '-waitingSince' })

  const [muted, setMuted] = useState(() => {
    try {
      return localStorage.getItem(SOUND_KEY) === 'off'
    } catch {
      return false
    }
  })
  const [tick, setTick] = useState(0)
  const known = useRef(null)

  useEffect(() => {
    const t = setInterval(() => setTick((n) => n + 1), 15000)
    return () => clearInterval(t)
  }, [])

  const rows = useMemo(
    () =>
      (data || []).slice().sort(
        (a, b) =>
          new Date(b.waitingSince || b.createdAt || 0).getTime() -
          new Date(a.waitingSince || a.createdAt || 0).getTime(),
      ),
    [data],
  )

  const waiting = rows.filter((a) => a.status === 'waiting')
  const active = rows.filter((a) => a.status === 'in_progress')
  const closed = rows.filter((a) => a.status === 'closed')
  const dropped = rows.filter((a) => a.status === 'cancelled' || a.status === 'refunded')

  useEffect(() => {
    const ids = waiting.map((a) => a.id)
    if (known.current === null) {
      known.current = ids
      return
    }
    const fresh = ids.filter((id) => !known.current.includes(id))
    known.current = ids
    if (fresh.length > 0 && !muted) beep()
  }, [waiting, muted])

  function toggleSound() {
    setMuted((m) => {
      const next = !m
      try {
        localStorage.setItem(SOUND_KEY, next ? 'off' : 'on')
      } catch {}
      if (!next) beep()
      return next
    })
  }

  const pendingTotal = [...waiting, ...active]
    .filter((a) => a.paymentStatus === 'paid')
    .reduce((s, a) => s + (Number(a.price) || 0), 0)
  const doneTotal = closed
    .filter((a) => a.paymentStatus === 'paid')
    .reduce((s, a) => s + (Number(a.price) || 0), 0)
  const refundOwed = rows
    .filter((a) => Number(a.refundPercent) > 0 && a.refundStatus !== 'done')
    .reduce((s, a) => s + (Number(a.refundAmount) || 0), 0)
  const currency = rows[0]?.currency || '$'

  function Card({ appt, showEnter }) {
    const mins = waitMinutes(appt.waitingSince)
    return (
      <article className="card p-4 flex flex-col">
        <div className="flex items-center justify-between text-[11px] text-white/35">
          <span className="inline-flex items-center gap-1.5">
            {appt.type === 'call' ? <Phone size={12} /> : <MessageSquare size={12} />}
            {APPT_TYPE[appt.type]} · {formatPrice(appt.price, appt.currency)}
          </span>
          <span className="tabular-nums">#{appt.number}</span>
        </div>

        <p className="text-[13.5px] text-white/90 font-semibold mt-1.5">
          {appt.dreamer || 'حالم'} <span className="text-white/35 font-normal">· {appt.marital || 'حالة غير محددة'}</span>
        </p>
        <p className="text-[12.5px] text-white/65 leading-relaxed mt-1.5 line-clamp-4 whitespace-pre-line">
          {appt.dreamText}
        </p>

        <div className="flex items-center gap-2 mt-2 flex-wrap">
          <span className="inline-flex items-center gap-1 text-[10.5px] text-amber-200/80">
            <Clock3 size={11} /> انتظار {mins} دقيقة
          </span>
          {appt.paymentStatus === 'paid' ? (
            <span className="text-[10.5px] text-emerald-200/80 inline-flex items-center gap-1">
              <CheckCheck size={11} /> الدفع مؤكد
            </span>
          ) : (
            <span className="text-[10.5px] text-red-200/80">الدفع غير مؤكد</span>
          )}
        </div>

        {showEnter && (
          <button
            onClick={() => navigate(`/live-chat/${appt.id}`)}
            className={[
              'mt-3 rounded-xl min-h-[44px] flex items-center justify-center gap-2 text-[12.5px] font-bold',
              appt.status === 'waiting' ? 'btn-purple' : 'btn-ghost',
            ].join(' ')}
          >
            {appt.status === 'waiting'
              ? appt.paymentStatus === 'paid'
                ? 'دخول الغرفة'
                : 'فتح الموعد لتأكيد الدفع'
              : 'متابعة الغرفة'}
          </button>
        )}
        {appt.status === 'closed' && (
          <button
            onClick={() => navigate(`/live-chat/${appt.id}`)}
            className="mt-3 rounded-xl min-h-[40px] text-[12px] border border-white/10 text-white/60 hover:bg-white/[0.06] transition-colors"
          >
            عرض الملخص
          </button>
        )}
      </article>
    )
  }

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="card p-4">
          <div className="flex items-center gap-2 text-amber-200/80 text-[11px]">
            <Clock3 size={12} /> بانتظار الدخول
          </div>
          <p className="font-display text-3xl text-white/95 mt-1">{waiting.length}</p>
        </div>
        <div className="card p-4">
          <div className="flex items-center gap-2 text-[#c4b5fd] text-[11px]">
            <ShieldCheck size={12} /> في الغرفة الآن
          </div>
          <p className="font-display text-3xl text-white/95 mt-1">{active.length}</p>
        </div>
        <div className="card p-4">
          <div className="flex items-center gap-2 text-primary/80 text-[11px]">
            <Wallet size={12} /> معلّق
          </div>
          <p className="font-display text-2xl text-white/95 mt-1 tabular-nums">
            {formatPrice(pendingTotal, currency)}
          </p>
        </div>
        <div className="card p-4 border-emerald-300/25">
          <div className="flex items-center gap-2 text-emerald-200/80 text-[11px]">
            <TrendingUp size={12} /> مكتمل
          </div>
          <p className="font-display text-2xl text-primary mt-1 tabular-nums">
            {formatPrice(doneTotal, currency)}
          </p>
        </div>
      </div>

      <div className="flex items-center justify-between gap-2">
        <p className="text-[12px] text-white/45">المواعيد المنتظرة الآن</p>
        <button
          onClick={toggleSound}
          className="inline-flex items-center gap-1.5 rounded-full px-3 min-h-[36px] text-[11.5px] border border-white/12 text-white/70 hover:bg-white/10 transition-colors"
        >
          {muted ? <BellOff size={12} /> : <BellRing size={12} />}
          {muted ? 'التنبيه صامت' : 'التنبيه مفعّل'}
        </button>
      </div>

      {loading ? (
        <div className="flex justify-center py-16 text-primary/70">
          <Loader2 className="animate-spin" />
        </div>
      ) : waiting.length === 0 && active.length === 0 ? (
        <div className="card p-8 text-center">
          <Inbox size={22} className="mx-auto text-primary/60" />
          <p className="text-white/45 text-[13px] mt-3">
            لا مواعيد منتظرة الآن — يظهر هنا كل حجز جديد فوراً مع تنبيه صوتي.
          </p>
        </div>
      ) : (
        <>
          {waiting.length > 0 && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {waiting.map((a) => (
                <Card key={a.id} appt={a} showEnter />
              ))}
            </div>
          )}
          {active.length > 0 && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {active.map((a) => (
                <Card key={a.id} appt={a} showEnter />
              ))}
            </div>
          )}
        </>
      )}

      {refundOwed > 0 && (
        <div className="card-soft p-4 border border-red-400/25">
          <p className="text-[12px] text-red-200/90 flex items-center gap-1.5">
            <Ban size={12} /> مبالغ إرجاع مستحقة: {formatPrice(refundOwed, currency)}
          </p>
          <p className="text-[11px] text-white/40 mt-1 leading-relaxed">
            مواعيد أُلغيت وتنتظر إعادة المبلغ تحويلاً إلى أصحابها. افتح الموعد واضغط «تم إرجاع
            المبلغ» بعد التحويل.
          </p>
          <div className="mt-2 space-y-1.5">
            {rows
              .filter((a) => Number(a.refundPercent) > 0 && a.refundStatus !== 'done')
              .map((a) => (
                <button
                  key={a.id}
                  onClick={() => navigate(`/live-chat/${a.id}`)}
                  className="w-full text-right text-[11.5px] text-white/65 rounded-xl border border-white/10 bg-white/[0.03] px-3 py-2 hover:bg-white/[0.07] transition-colors"
                >
                  #{a.number} · {a.dreamer || 'حالم'} ·{' '}
                  {formatPrice(Number(a.refundAmount) || 0, a.currency)} ({a.refundPercent}%)
                </button>
              ))}
          </div>
        </div>
      )}

      {closed.length > 0 && (
        <section className="card p-4 md:p-5">
          <h3 className="font-display text-lg text-white/95">مواعيد مكتملة ({closed.length})</h3>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3 mt-3">
            {closed.slice(0, 8).map((a) => (
              <Card key={a.id} appt={a} />
            ))}
          </div>
        </section>
      )}

      {dropped.length > 0 && (
        <section className="card p-4 md:p-5">
          <h3 className="font-display text-lg text-white/95">
            ملغاة / مسترجعة ({dropped.length})
          </h3>
          <p className="text-[11px] text-white/35 mt-1 leading-relaxed">
            تبقى في السجل ولا تُحذف — {APPT_STATUS.refunded} و{APPT_STATUS.cancelled}.
          </p>
          <div className="mt-3 -mx-1 overflow-x-auto">
            <table className="w-full text-[12px] min-w-[440px]">
              <thead>
                <tr className="text-white/35 text-[11px]">
                  <th className="text-right font-normal pb-2 px-1">الموعد</th>
                  <th className="text-right font-normal pb-2 px-1">الحالم</th>
                  <th className="text-right font-normal pb-2 px-1">المبلغ</th>
                  <th className="text-right font-normal pb-2 px-1">الحالة</th>
                </tr>
              </thead>
              <tbody>
                {dropped.slice(0, 12).map((a) => (
                  <tr
                    key={a.id}
                    onClick={() => navigate(`/live-chat/${a.id}`)}
                    className="border-t border-white/[0.06] cursor-pointer hover:bg-white/[0.03]"
                  >
                    <td className="py-2.5 px-1 text-white/60 tabular-nums">#{a.number}</td>
                    <td className="py-2.5 px-1 text-white/75 truncate max-w-[140px]">
                      {a.dreamer || 'حالم'}
                    </td>
                    <td className="py-2.5 px-1 text-white/70 tabular-nums">
                      {formatPrice(Number(a.refundAmount) || 0, a.currency)}
                      {a.refundPercent ? ` (${a.refundPercent}%)` : ''}
                    </td>
                    <td className="py-2.5 px-1 text-white/50">
                      {APPT_STATUS[a.status] || a.status}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      <p className="text-[11px] text-white/28 leading-relaxed">
        كل موعد جديد يظهر هنا فوراً مع صوت تنبيه. لا يوجد رصيد داخل التطبيق: المبالغ تُحوَّل إليك
        مباشرة، وهذه اللوحة تسجّل ما هو معلّق وما اكتمل بعد تأكيد الدفع فقط.
      </p>
    </div>
  )
}
