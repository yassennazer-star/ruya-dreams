import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import {
  ArrowRight,
  GraduationCap,
  Clock3,
  ShieldCheck,
  Loader2,
  Phone,
  MessageSquare,
  Coins,
  CheckCircle2,
  Smartphone,
  RefreshCw,
  AlertTriangle,
  PlayCircle,
} from 'lucide-react'
import { db } from '../lib/db'
import { auth } from '../lib/auth'
import { payments } from '../lib/payments'
import { useSession } from '../hooks/useSession'
import { usePricing } from '../hooks/usePricing'
import { createAppointment } from '../hooks/appointments'
import { readDraft, patchDraft } from '../hooks/useDraft'
import {
  DREAMS,
  GROUP,
  PACKAGES,
  EXPERT_NAME,
  findPackage,
  formatTrPrice,
  formatUsdPrice,
  formatPrice,
  playStoreUrl,
} from '../constants'

const STORE_ERRORS = {
  STORE_UNMAPPED:
    'هذه الباقة غير متاحة للشراء من داخل التطبيق حالياً. يمكنك اختيار باقة أخرى أو المحاولة لاحقاً.',
  STORE_NOT_READY: 'الشراء من داخل التطبيق غير جاهز بعد. حاول لاحقاً أو راسل المفسر.',
  STORE_LINKED_ELSEWHERE:
    'هذه المشتريات مرتبطة بحساب آخر في التطبيق. سجّل الدخول بالحساب الذي اشترى به.',
  STORE_CANCELLED: '',
}

export default function Payment() {
  const navigate = useNavigate()
  const { user } = useSession()
  const draft = useMemo(() => readDraft(), [])
  const { pricing } = usePricing()

  const [pkgSku, setPkgSku] = useState(() => PACKAGES.find((p) => p.best)?.id || PACKAGES[0].id)
  const [name, setName] = useState(() => readDraft()?.name || '')
  const [sent, setSent] = useState('')
  const [orderError, setOrderError] = useState('')
  const [busy, setBusy] = useState(false)
  const [restoring, setRestoring] = useState(false)
  const [restoreNote, setRestoreNote] = useState('')
  const [store, setStore] = useState({ checked: false, available: false, platform: null })
  const [storePrices, setStorePrices] = useState({})
  const requestId = useRef('req' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6))

  const pkg = findPackage(pkgSku) || PACKAGES[0]

  // هل هذه نسخة المتجر (Google Play) التي تستطيع البيع داخلها؟
  useEffect(() => {
    let alive = true
    ;(async () => {
      try {
        const s = await payments.storeStatus()
        if (!alive) return
        setStore({
          checked: true,
          available: !!s.available,
          platform: s.platform || null,
          reason: s.reason || null,
        })
        if (s.available) {
          try {
            const prices = await payments.storePrices()
            if (alive) setStorePrices(prices || {})
          } catch {
            /* الأسعار المحلية غير متاحة — نعرض السعر المرجعي */
          }
        }
      } catch {
        if (alive) setStore({ checked: true, available: false, platform: null, reason: 'lookup' })
      }
    })()
    return () => {
      alive = false
    }
  }, [])

  async function recordDream(paymentStatus) {
    if (!draft) return
    const current = auth.getCurrentUser() || user
    await db.insertShared(
      DREAMS,
      {
        text: draft.text.trim(),
        marital: draft.marital || '',
        kind: 'expert',
        status: 'awaiting',
        interpretation: '',
        userId: current?.id || '',
        dreamer: name.trim(),
        paidSku: pkg.id,
        packageName: pkg.name,
        amountTry: pkg.price_tr,
        amountUsd: pkg.price_usd,
        payment: 'google_play',
        paymentStatus,
        paidAt: new Date().toISOString(),
        submittedAt: new Date().toISOString(),
      },
      requestId.current,
      { groupId: GROUP, visibleTo: 'creator-and-admin' },
    )
  }

  async function payWithStore() {
    if (busy || !draft) return
    setBusy(true)
    setOrderError('')
    setSent('')
    try {
      patchDraft({ pkg: pkg.id, name: name.trim() })

      // الشراء يُربط بالحساب: نسجّل الدخول أولاً إن لم يكن مسجّلاً
      if (!(auth.getCurrentUser() || user)) {
        const signed = await auth.signIn()
        if (!signed) {
          setBusy(false)
          return
        }
      }

      await payments.checkout({
        sku: pkg.id,
        name: pkg.name,
        amount: pkg.price_usd,
        currency: 'USD',
        metadata: { kind: 'expert-dream', dreamSku: pkg.id },
      })

      // الشراء انتهى من نافذة المتجر — نتحقق من السجل ثم نحفظ الحلم
      let verified = false
      try {
        verified = await payments.hasPurchased(pkg.id)
      } catch {
        verified = false
      }

      try {
        await recordDream(verified ? 'confirmed' : 'verifying')
        setSent(verified ? 'confirmed' : 'verifying')
      } catch (e) {
        setOrderError(e?.say || 'تم الدفع لكن تعذّر حفظ حلمك في السجل. حاول مرة أخرى.')
      }
    } catch (e) {
      const code = e?.code || ''
      if (code === 'STORE_CANCELLED') {
        // أغلق المستخدم نافذة المتجر — لا رسالة خطأ
      } else if (STORE_ERRORS[code] !== undefined) {
        setOrderError(STORE_ERRORS[code])
      } else {
        setOrderError('تعذّر إتمام الشراء. حاول مرة أخرى.')
      }
    } finally {
      setBusy(false)
    }
  }

  async function restorePurchases() {
    if (restoring) return
    setRestoring(true)
    setRestoreNote('')
    try {
      const res = await payments.restorePurchases()
      const found = Number(res?.found) || 0
      setRestoreNote(
        found > 0
          ? `تم استرجاع ${found} عملية شراء على هذا الحساب.`
          : 'لا توجد عمليات شراء سابقة على هذا الحساب.',
      )
    } catch {
      setRestoreNote('تعذّر استرجاع المشتريات الآن. حاول مرة أخرى.')
    } finally {
      setRestoring(false)
    }
  }

  async function orderService(kind) {
    if (busy) return
    setBusy(true)
    setOrderError('')
    try {
      // الحجز مربوط بالحساب حتى يجد صاحبه موعده على أي جهاز
      let current = auth.getCurrentUser() || user
      if (!current) {
        current = await auth.signIn()
        if (!current) {
          setBusy(false)
          return
        }
      }
      const price = kind === 'call' ? pricing.callPrice : pricing.messagePrice
      const appt = await createAppointment({
        userId: current.id,
        dreamer: name.trim(),
        dreamText: draft.text,
        marital: draft.marital,
        type: kind,
        price,
        currency: pricing.currency,
      })
      patchDraft({ pkg: kind, name: name.trim() })
      navigate(`/live-chat/${appt.id}`)
    } catch (e) {
      setOrderError(e?.say || 'تعذّر فتح غرفة الموعد الآن. حاول مرة أخرى.')
      setBusy(false)
    }
  }

  if (!draft) {
    return (
      <div className="card p-8 text-center">
        <h3 className="font-display text-xl text-white/90">لا يوجد حلم محفوظ</h3>
        <p className="text-white/45 text-[13px] mt-2 leading-relaxed">
          اكتب حلمك أولاً، ثم اختر «تفسير بشري مفصّل».
        </p>
        <button
          onClick={() => navigate('/')}
          className="btn-gold mt-5 rounded-full px-6 min-h-[46px] font-bold text-[13px]"
        >
          اكتب حلمك
        </button>
      </div>
    )
  }

  const storePrice = storePrices[pkg.id]?.priceString || ''
  const canBuy = store.available && !sent

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between fade-up">
        <Link
          to="/review"
          className="inline-flex items-center gap-1.5 text-[13px] text-white/50 hover:text-white/80 min-h-[44px]"
        >
          <ArrowRight size={16} /> رجوع
        </Link>
      </div>

      <header className="fade-up">
        <div className="flex items-center gap-2 text-[11px] text-[#c4b5fd]">
          <GraduationCap size={13} /> تفسير بشري مفصّل
        </div>
        <h2 className="font-display text-2xl md:text-3xl text-white/95 mt-1.5">
          طلب تفسير من المفسر {EXPERT_NAME}
        </h2>
        <p className="text-white/45 text-[13px] mt-1.5 leading-relaxed">
          اختر الباقة وأكمل الدفع، ويصل حلمك إلى المفسر مباشرة — يفسّره خلال ٢٤ ساعة ويصلك إشعار
          لحظة جهوزه.
        </p>
      </header>

      {/* الباقة */}
      <section className="card p-4 md:p-5 fade-up" style={{ animationDelay: '60ms' }}>
        <p className="text-xs text-white/50 mb-2.5">الباقة</p>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          {PACKAGES.map((p) => {
            const active = p.id === pkgSku
            return (
              <button
                key={p.id}
                onClick={() => setPkgSku(p.id)}
                className={[
                  'text-right rounded-2xl p-3.5 border transition-all min-h-[76px]',
                  active
                    ? 'border-[#a78bfa]/60 bg-[#a78bfa]/10'
                    : 'border-white/10 bg-white/[0.03] hover:border-[#a78bfa]/40',
                ].join(' ')}
              >
                <p className="text-white/90 text-[13.5px] font-semibold flex items-center gap-2">
                  {p.name}
                  {p.best && (
                    <span className="text-[10px] bg-[#a78bfa] text-[#140f26] rounded-full px-2 py-0.5 font-bold">
                      الأفضل
                    </span>
                  )}
                </p>
                <p className="text-white/40 text-[11.5px] mt-1">{p.description}</p>
                <div className="mt-2 space-y-1">
                  <p className="flex items-center justify-between gap-2">
                    <span className="text-[10.5px] text-white/30">السعر التركي</span>
                    <span className="text-primary text-[12.5px] tabular-nums" dir="ltr">
                      {formatTrPrice(p)}
                    </span>
                  </p>
                  <p className="flex items-center justify-between gap-2">
                    <span className="text-[10.5px] text-white/30">السعر الدولاري</span>
                    <span className="text-primary/85 text-[12.5px] tabular-nums" dir="ltr">
                      {formatUsdPrice(p)}
                    </span>
                  </p>
                </div>
              </button>
            )
          })}
        </div>
      </section>

      {/* الاسم والملخّص */}
      <section className="card p-4 md:p-5 fade-up" style={{ animationDelay: '100ms' }}>
        <label className="block text-xs text-white/50 mb-2">اسمك (يظهر للمفسر)</label>
        <input
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="اكتب اسمك"
          className="w-full bg-white/[0.04] border border-white/10 rounded-2xl px-3.5 min-h-[48px] text-[14px] text-white/90 outline-none focus:border-[#a78bfa]/60"
        />
        <div className="mt-3 flex items-start gap-2 text-[11.5px] text-white/40 leading-relaxed">
          <Clock3 size={13} className="mt-0.5 shrink-0 text-[#c4b5fd]" />
          الحلم: «{draft.text.trim().slice(0, 70)}
          {draft.text.trim().length > 70 ? '…' : ''}»
          {draft.marital ? ` — ${draft.marital}` : ''}
        </div>
      </section>

      {/* الدفع عبر Google Play */}
      <section
        className="card p-4 md:p-5 fade-up border-emerald-300/25"
        style={{ animationDelay: '150ms' }}
      >
        <div className="flex items-center gap-2 text-[11px] text-emerald-200/85">
          <ShieldCheck size={13} /> الدفع داخل التطبيق
        </div>

        {!store.checked ? (
          <div className="mt-4 flex items-center justify-center gap-2 text-[12.5px] text-white/40 min-h-[56px]">
            <Loader2 size={16} className="animate-spin" /> جارٍ التحقق من طريقة الدفع…
          </div>
        ) : store.available ? (
          <>
            <button
              onClick={payWithStore}
              disabled={busy || !canBuy}
              className="btn-green w-full rounded-2xl min-h-[62px] flex flex-col items-center justify-center gap-0.5 font-bold text-[15px] disabled:opacity-70 mt-3"
            >
              <span className="flex items-center gap-2">
                {busy ? <Loader2 size={19} className="animate-spin" /> : <PlayCircle size={19} />}
                ادفع عبر Google Play
              </span>
              <span className="text-[12px] font-semibold opacity-90 tabular-nums" dir="ltr">
                {storePrice || formatUsdPrice(pkg)}
              </span>
            </button>
            <p className="mt-3 text-[11.5px] text-white/40 leading-relaxed">
              الدفع يتم داخل متجر Google Play بأمان، ويفسّر المفسر حلمك خلال ٢٤ ساعة من تأكيد
              الشراء ويصلك إشعار لحظة جهوزه.
            </p>

            <button
              onClick={restorePurchases}
              disabled={restoring}
              className="mt-3 inline-flex items-center gap-1.5 text-[11.5px] text-white/45 hover:text-white/75 min-h-[38px] disabled:opacity-50"
            >
              <RefreshCw size={12} className={restoring ? 'animate-spin' : ''} /> استرجاع المشتريات
            </button>
            {restoreNote && (
              <p className="text-[11.5px] text-white/50 leading-relaxed">{restoreNote}</p>
            )}
          </>
        ) : (
          <div className="mt-3">
            <div className="flex items-start gap-2.5 rounded-2xl border border-white/10 bg-white/[0.03] p-3.5">
              <Smartphone size={16} className="mt-0.5 shrink-0 text-primary/80" />
              <div className="min-w-0">
                <p className="text-[13px] text-white/80 font-semibold">
                  الشراء متاح داخل تطبيق Google Play
                </p>
                <p className="text-[11.5px] text-white/45 leading-relaxed mt-1">
                  الدفع في هذا التطبيق يتم عبر Google Play فقط. حمّل التطبيق من Google Play ثم
                  أكمل طلب التفسير من داخله — لا يمرّ أي مبلغ عبر هذه الصفحة.
                </p>
                <p className="text-[11.5px] text-white/40 leading-relaxed mt-2">
                  الباقة المختارة: {pkg.name} — {formatTrPrice(pkg)} أو {formatUsdPrice(pkg)}.
                </p>
              </div>
            </div>
            <a
              href={playStoreUrl()}
              target="_blank"
              rel="noreferrer"
              className="btn-gold w-full mt-3 rounded-2xl min-h-[52px] flex items-center justify-center gap-2 font-bold text-[14px]"
            >
              <PlayCircle size={18} /> افتح Google Play
            </a>
            <p className="mt-2.5 text-[11px] text-white/30 leading-relaxed flex items-start gap-1.5">
              <AlertTriangle size={12} className="mt-0.5 shrink-0" />
              حلمك محفوظ في هذه الصفحة — يمكنك إكمال الطلب من التطبيق في أي وقت.
            </p>
          </div>
        )}

        {orderError && (
          <p className="mt-3 text-[12px] text-red-200 bg-red-500/10 border border-red-400/25 rounded-xl px-3 py-2 leading-relaxed">
            {orderError}
          </p>
        )}
      </section>

      {/* الخدمات المباشرة — الأسعار يحددها صاحب التطبيق */}
      {(pricing.callEnabled || pricing.messageEnabled) && (
        <section className="card p-4 md:p-5 fade-up" style={{ animationDelay: '200ms' }}>
          <div className="flex items-center gap-2 text-[11px] text-primary/85">
            <Coins size={13} /> خدمات مباشرة مع المفسر
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 mt-3">
            {pricing.callEnabled && (
              <button
                onClick={() => orderService('call')}
                disabled={busy}
                className="text-right rounded-2xl p-3.5 border border-white/10 bg-white/[0.03] hover:border-primary/40 transition-colors min-h-[84px] disabled:opacity-60"
              >
                <p className="text-white/90 text-[13.5px] font-semibold flex items-center gap-2">
                  <Phone size={14} className="text-primary/80" /> مكالمة مباشرة
                </p>
                <p className="text-white/40 text-[11.5px] mt-1">حديث صوتي مباشر مع المفسر</p>
                <p className="text-primary text-[13px] mt-1.5 tabular-nums">
                  {formatPrice(pricing.callPrice, pricing.currency)}
                </p>
              </button>
            )}
            {pricing.messageEnabled && (
              <button
                onClick={() => orderService('message')}
                disabled={busy}
                className="text-right rounded-2xl p-3.5 border border-white/10 bg-white/[0.03] hover:border-primary/40 transition-colors min-h-[84px] disabled:opacity-60"
              >
                <p className="text-white/90 text-[13.5px] font-semibold flex items-center gap-2">
                  <MessageSquare size={14} className="text-primary/80" /> رسالة تفسير مكتوبة
                </p>
                <p className="text-white/40 text-[11.5px] mt-1">تفسير مفصّل يكتبه المفسر لك</p>
                <p className="text-primary text-[13px] mt-1.5 tabular-nums">
                  {formatPrice(pricing.messagePrice, pricing.currency)}
                </p>
              </button>
            )}
          </div>
          <p className="mt-2.5 text-[11px] text-white/30 leading-relaxed">
            اختيار أي خدمة يفتح غرفة الموعد المباشر — تنتقل فوراً لغرفة الانتظار برقم موعدك، ثم
            تدخل الغرفة عند دخول المفسر وتتحدث معه كتابةً داخل التطبيق.
          </p>
        </section>
      )}

      {sent && (
        <div className="rounded-2xl px-4 py-3.5 text-[13px] leading-relaxed border bg-emerald-400/10 border-emerald-300/25 text-emerald-100/90 fade-up">
          <p className="flex items-start gap-2">
            <CheckCircle2 size={15} className="mt-0.5 shrink-0" />
            <span>
              {sent === 'confirmed'
                ? 'تم استلام الدفع وتسجيل حلمك عند المفسر. يكتب تفسيرك ويصلك إشعار فوري لحظة جهوزه.'
                : 'تم إتمام الشراء وتسجيل حلمك. قد يستغرق تأكيد الدفع من المتجر لحظات، ثم يبدأ المفسر بكتابة تفسيرك.'}
            </span>
          </p>
          <button
            onClick={() => navigate('/dreams')}
            className="block mt-2 text-primary font-semibold min-h-[36px]"
          >
            فتح سجل الأحلام
          </button>
        </div>
      )}

      <p className="text-[11px] text-white/28 flex items-start gap-1.5 leading-relaxed justify-center">
        <ShieldCheck size={12} className="mt-0.5 shrink-0" />
        التطبيق لا يحتفظ بأي مبلغ — الدفع يتم عبر متجر Google Play.
      </p>
    </div>
  )
}
