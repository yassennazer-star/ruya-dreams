import { useCallback, useEffect, useMemo, useState } from 'react'
import { createPortal } from 'react-dom'
import {
  ShieldCheck,
  Clock3,
  CheckCheck,
  Loader2,
  Send,
  Moon,
  Lock,
  Pencil,
  X,
  Wallet,
  Eye,
  BadgeCheck,
  TrendingUp,
  Info,
  Sparkles,
  Radio,
  BookOpen,
  Coins,
  Megaphone,
} from 'lucide-react'
import { auth } from '../lib/auth'
import { db } from '../lib/db'
import { push } from '../lib/push'
import { ai } from '../lib/ai'
import { useLiveShared } from '../lib/useLive'
import { useSession } from '../hooks/useSession'
import BlogPanel from '../components/BlogPanel'
import PricingPanel from '../components/PricingPanel'
import LivePanel from '../components/LivePanel'
import AdsPanel from '../components/AdsPanel'
import {
  DREAMS,
  APPOINTMENTS,
  DEFAULT_PRICING,
  EARNINGS,
  GROUP,
  PACKAGES,
  findPackage,
  STATUS_LABEL,
  LEGAL_NOTE,
  AD_VIEWS,
  AD_VIEW_RATE_USD,
  formatPrice,
} from '../constants'

function timeAgo(iso) {
  if (!iso) return ''
  const diff = Date.now() - new Date(iso).getTime()
  const m = Math.floor(diff / 60000)
  if (m < 1) return 'الآن'
  if (m < 60) return `قبل ${m} دقيقة`
  const h = Math.floor(m / 60)
  if (h < 24) return `قبل ${h} ساعة`
  return `قبل ${Math.floor(h / 24)} يوماً`
}

function hoursSince(iso) {
  if (!iso) return 0
  const ms = Date.now() - new Date(iso).getTime()
  return Number.isFinite(ms) ? ms / 3600000 : 0
}

const money = (n) => `${(Number(n) || 0).toLocaleString('en-US')} $`

const isDone = (status) => status === 'done' || status === 'interpreted'

export default function Interpreter() {
  const { user, isOwner } = useSession()
  const { data, loading } = useLiveShared(DREAMS, { order: '-createdAt' })
  const { data: earnings, loading: loadingEarnings } = useLiveShared(EARNINGS, { order: '-at' })
  const { data: adViews, loading: loadingViews } = useLiveShared(AD_VIEWS, { order: '-at' })
  const { data: appointments } = useLiveShared(APPOINTMENTS, { order: '-waitingSince' })

  const [view, setView] = useState('requests')
  const [tab, setTab] = useState('awaiting')
  const [editing, setEditing] = useState(null)
  const [draft, setDraft] = useState('')
  const [sending, setSending] = useState(false)
  const [error, setError] = useState('')
  const [toast, setToast] = useState('')
  const [suggesting, setSuggesting] = useState(false)

  const [totals, setTotals] = useState({ views: 0, viewsToday: 0, iban: 0 })
  const [confirmingPay, setConfirmingPay] = useState('')

  const adsRevenue = totals.views * AD_VIEW_RATE_USD

  const ledger = useMemo(() => {
    const payments = (earnings || []).map((e) => ({
      id: 'e-' + e.id,
      at: e.at || e.createdAt || '',
      type: e.type === 'ad' ? 'ad' : 'iban',
      amount: Number(e.amount) || 0,
      dreamer: e.dreamer || '—',
    }))
    const views = (adViews || []).map((v) => ({
      id: 'v-' + (v.id || v.at),
      at: v.at || v.createdAt || '',
      type: 'ad',
      amount: AD_VIEW_RATE_USD,
      dreamer: 'مشاهدة صفحة الانتظار',
    }))
    const rooms = (appointments || [])
      .filter((a) => a.status === 'closed')
      .map((a) => ({
        id: 'a-' + a.id,
        at: a.closedAt || a.waitingSince || a.createdAt || '',
        type: 'appointment',
        amount: Number(a.price) || 0,
        currency: a.currency || DEFAULT_PRICING.currency,
        dreamer: a.dreamer || '',
      }))
        return [...payments, ...views].sort(
      (a, b) => new Date(b.at || 0).getTime() - new Date(a.at || 0).getTime(),
    )
  }, [earnings, adViews, appointments])

  // ── الأحلام المعلّقة: كل ما لم يُفسَّر بعد، أياً كان نوعه ──
  const pending = useMemo(
    () => (data || []).filter((d) => !isDone(d.status)),
    [data],
  )
  const answered = useMemo(
    () => (data || []).filter((d) => isDone(d.status)),
    [data],
  )
  const rows = tab === 'awaiting' ? pending : answered
  const overdue = pending.filter((d) => hoursSince(d.submittedAt || d.createdAt) > 24).length

  const loadTotals = useCallback(async () => {
    try {
      const today = new Date().toISOString().slice(0, 10)
      const [views, viewsToday, iban] = await Promise.all([
        db.countShared(AD_VIEWS),
        db.countShared(AD_VIEWS, { day: today }),
        db.sumShared(EARNINGS, 'amount', { type: 'iban' }),
      ])
      setTotals({
        views: Number(views) || 0,
        viewsToday: Number(viewsToday) || 0,
        iban: Number(iban) || 0,
      })
    } catch {}
  }, [])

  useEffect(() => {
    if (isOwner) loadTotals()
  }, [isOwner, loadTotals, earnings, adViews])

  function flash(msg) {
    setToast(msg)
    setTimeout(() => setToast(''), 3200)
  }

  function openAnswer(dream) {
    setEditing(dream)
    setDraft(dream.interpretation || '')
    setError('')
  }

  async function suggestAi() {
    if (!editing) return
    setSuggesting(true)
    setError('')
    try {
      const prompt = `أنت مفسر أحلام إسلامي، فسّر هذا الحلم بشكل مختصر ومطمئن: «${String(
        editing.text || '',
      ).trim()}» للـ «${editing.marital || 'غير محددة'}».

اكتب التفسير بالعربية الفصحى في فقرة من ٤ إلى ٥ أسطر، ثم سطر أخير يبدأ بـ "خلاصة:". لا تدّعِ معرفة الغيب.`
      const res = await ai.run(prompt)
      const text = (res?.text || '').trim()
      if (!text) throw new Error('EMPTY')
      setDraft(text)
    } catch (e) {
      setError(e?.say || 'تعذّر توليد اقتراح الآن. اكتب التفسير يدوياً.')
    } finally {
      setSuggesting(false)
    }
  }

  async function sendAnswer() {
    if (!editing) return
    if (draft.trim().length < 15) {
      setError('اكتب تفسيراً كاملاً (١٥ حرفاً على الأقل) قبل الإرسال.')
      return
    }
    setSending(true)
    setError('')
    try {
      await db.updateShared(
        DREAMS,
        editing.id,
        {
          interpretation: draft.trim(),
          status: 'done',
          interpretedAt: new Date().toISOString(),
          interpreterName: user?.displayName || user?.email || 'المفسر',
        },
        { groupId: GROUP },
      )
      if (editing.userId) {
        try {
          await push.send(editing.userId, {
            title: 'تفسيرك جاهز 🌙',
            body: 'كتب المفسر تفسير حلمك — اضغط لقراءته الآن.',
            url: '#/dreams',
          })
        } catch {}
      }
      setEditing(null)
      setDraft('')
      flash('تم إرسال التفسير وإشعار صاحب الحلم.')
    } catch (e) {
      setError(e?.say || 'تعذّر حفظ التفسير. حاول مرة أخرى.')
    } finally {
      setSending(false)
    }
  }

  async function confirmPayment(dream) {
    setConfirmingPay(dream.id)
    try {
      const pkg = findPackage(dream.paidSku) || PACKAGES[0]
      await db.insertShared(
        EARNINGS,
        {
          type: 'iban',
          amount: pkg.price_usd,
          amountTry: pkg.price_tr,
          currency: 'USD',
          dreamer: dream.dreamer || 'حالم',
          dreamId: dream.id,
          note: pkg.name,
          at: new Date().toISOString(),
        },
        undefined,
        { groupId: GROUP, visibleTo: 'group' },
      )
      await db.updateShared(
        DREAMS,
        dream.id,
        { paymentStatus: 'paid', paidAt: new Date().toISOString() },
        { groupId: GROUP },
      )
      flash('سُجّل الدفع في سجل الأرباح.')
      loadTotals()
    } catch (e) {
      flash(e?.say || 'تعذّر تسجيل الدفع. حاول مرة أخرى.')
    } finally {
      setConfirmingPay('')
    }
  }

  if (!user) {
    return (
      <div className="card p-8 text-center">
        <div className="w-16 h-16 mx-auto rounded-full bg-primary/10 border border-primary/25 grid place-items-center">
          <Lock size={26} className="text-primary" />
        </div>
        <h3 className="font-display text-xl text-white/90 mt-4">لوحة المفسرين</h3>
        <p className="text-white/45 text-[13px] mt-2 leading-relaxed max-w-sm mx-auto">
          هذه اللوحة مخصّصة لصاحب التطبيق والمفسرين المعتمدين. سجّل الدخول للمتابعة.
        </p>
        <button
          onClick={() => auth.signIn()}
          className="btn-gold mt-5 rounded-full px-6 min-h-[46px] font-bold text-[13px]"
        >
          تسجيل الدخول
        </button>
      </div>
    )
  }

  if (!isOwner) {
    return (
      <div className="card p-8 text-center">
        <div className="w-16 h-16 mx-auto rounded-full bg-white/5 border border-white/10 grid place-items-center">
          <Lock size={26} className="text-white/40" />
        </div>
        <h3 className="font-display text-xl text-white/90 mt-4">غير مصرّح</h3>
        <p className="text-white/45 text-[13px] mt-2 leading-relaxed max-w-sm mx-auto">
          هذه اللوحة لصاحب التطبيق فقط. إن كنت مفسراً معتمداً فاطلب من صاحب التطبيق منحك صلاحية
          الوصول.
        </p>
      </div>
    )
  }

  const TABS = [
    { key: 'requests', label: 'الطلبات', icon: Clock3 },
    { key: 'live', label: 'المواعيد المباشرة', icon: Radio },
    { key: 'earnings', label: 'المحفظة والأرباح', icon: Wallet },
    { key: 'blog', label: 'المدونة', icon: BookOpen },
    { key: 'pricing', label: 'التسعير', icon: Coins },
    { key: 'ads', label: 'الإعلانات', icon: Megaphone },
  ]

  const heading = {
    requests: 'الطلبات المدفوعة',
    live: 'غرفة المواعيد المباشرة',
    earnings: 'المحفظة والأرباح',
    blog: 'لوحة المدونة',
    pricing: 'إعدادات التسعير',
    ads: 'إعلانات AdMob',
  }[view]

  return (
    <div className="space-y-5">
      <header className="fade-up flex items-start justify-between gap-3">
        <div>
          <div className="flex items-center gap-2 text-primary/80 text-xs">
            <ShieldCheck size={13} /> لوحة التحكم
          </div>
          <h2 className="font-display text-2xl md:text-3xl text-white/95 mt-1">{heading}</h2>
          <p className="text-white/45 text-[13px] mt-1 leading-relaxed">
            {view === 'requests'
              ? 'كل حلم لم يُفسَّر بعد يظهر هنا — أكّد الدفع، واكتب التفسير ليصل صاحبه إشعار فوري.'
              : view === 'earnings'
              ? 'أرباح الإعلانات تُحسب من مشاهدات صفحة الانتظار، والمدفوعات من مشتريات Google Play.'
              : view === 'live'
              ? 'كل حجز جديد يظهر هنا مع تنبيه صوتي — ادخل الغرفة للدردشة وإغلاق الموعد.'
              : view === 'blog'
              ? 'اكتب المقالات التي تظهر للمستخدمين في صفحة المدونة.'
              : view === 'pricing'
              ? 'أنت تحدد سعر المكالمة والرسالة، ويظهر ذلك لكل المستخدمين فوراً.'
              : 'معرّفات AdMob الإعلان البيني والبانر، وحالة الإعلانات في نسخة المتجر.'}
          </p>
        </div>
      </header>

      <div className="flex gap-2 flex-wrap">
        {TABS.map((t) => {
          const Icon = t.icon
          return (
            <button
              key={t.key}
              onClick={() => setView(t.key)}
              className={[
                'px-3.5 min-h-[42px] rounded-full text-[12.5px] border transition-colors inline-flex items-center gap-1.5',
                view === t.key
                  ? 'bg-primary text-[#0b1024] border-primary font-bold'
                  : 'bg-white/[0.04] border-white/10 text-white/60 hover:text-white/85',
              ].join(' ')}
            >
              <Icon size={13} />
              {t.label}
            </button>
          )
        })}
      </div>

      {toast && (
        <div className="rounded-2xl px-4 py-3 text-[13px] bg-emerald-400/10 border border-emerald-300/25 text-emerald-200/90">
          {toast}
        </div>
      )}

      {view === 'requests' && (
        <>
          <div className="grid grid-cols-2 gap-3">
            <div className="card p-4">
              <div className="flex items-center gap-2 text-amber-200/80 text-[11px]">
                <Clock3 size={12} /> بانتظار التفسير
              </div>
              <p className="font-display text-3xl text-white/95 mt-1">{pending.length}</p>
              {overdue > 0 && (
                <p className="text-[10.5px] text-amber-200/70 mt-1">
                  {overdue} تجاوزت ٢٤ ساعة
                </p>
              )}
            </div>
            <div className="card p-4">
              <div className="flex items-center gap-2 text-emerald-200/80 text-[11px]">
                <CheckCheck size={12} /> تم تفسيرها
              </div>
              <p className="font-display text-3xl text-white/95 mt-1">{answered.length}</p>
            </div>
          </div>

          <div className="flex gap-2">
            {[
              { key: 'awaiting', label: 'بانتظار التفسير' },
              { key: 'done', label: 'تم التفسير' },
            ].map((t) => (
              <button
                key={t.key}
                onClick={() => setTab(t.key)}
                className={[
                  'px-4 min-h-[42px] rounded-full text-[13px] border transition-colors',
                  tab === t.key
                    ? 'bg-primary/15 text-primary border-primary/40 font-bold'
                    : 'bg-white/[0.04] border-white/10 text-white/60 hover:text-white/85',
                ].join(' ')}
              >
                {t.label}
              </button>
            ))}
          </div>

          {loading ? (
            <div className="flex justify-center py-16 text-primary/70">
              <Loader2 className="animate-spin" />
            </div>
          ) : rows.length === 0 ? (
            <div className="card p-8 text-center">
              <Moon size={22} className="mx-auto text-primary/60" />
              <p className="text-white/45 text-[13px] mt-3">
                {tab === 'awaiting' ? 'لا طلبات معلّقة — كل الأحلام فُسّرت.' : 'لم تُفسَّر أي طلبات بعد.'}
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {rows.map((d, i) => {
                const late = !isDone(d.status) && hoursSince(d.submittedAt || d.createdAt) > 24
                return (
                  <article
                    key={d.id}
                    className="card p-4 fade-up flex flex-col"
                    style={{ animationDelay: `${Math.min(i, 6) * 40}ms` }}
                  >
                    <div className="flex items-center justify-between text-[11px] text-white/35">
                      <span>{timeAgo(d.submittedAt || d.createdAt)}</span>
                      <span
                        className={
                          isDone(d.status) ? 'text-emerald-200/80' : 'text-amber-200/80'
                        }
                      >
                        {STATUS_LABEL[d.status] || 'قيد المراجعة'}
                      </span>
                    </div>
                    <p className="text-white/85 text-[14px] leading-relaxed mt-2 line-clamp-4 whitespace-pre-line">
                      {d.text}
                    </p>
                    <p className="text-[11px] text-white/35 mt-2">
                      {d.dreamer ? `${d.dreamer} • ` : ''}
                      {d.marital || 'حالة غير محددة'}
                      {' • '}
                      {d.kind === 'expert' ? 'طلب مفسر' : 'تفسير آلي'}
                    </p>
                    {d.packageName && (
                      <div className="mt-1 space-y-0.5">
                        <p className="text-[11px] text-primary/60">{d.packageName}</p>
                        {d.amountTry ? (
                          <p className="text-[11px] text-primary/60 tabular-nums" dir="ltr">
                            {d.amountTry} TL
                          </p>
                        ) : null}
                        {d.amountUsd ? (
                          <p className="text-[11px] text-primary/50 tabular-nums" dir="ltr">
                            {d.amountUsd} $
                          </p>
                        ) : null}
                      </div>
                    )}

                    {late && (
                      <p className="mt-2 text-[11px] text-red-300/85 leading-relaxed">
                        تجاوز الطلب ٢٤ ساعة دون تفسير — يفضّل الرد عليه الآن.
                      </p>
                    )}

                    {d.paymentStatus === 'paid' ? (
                      <p className="mt-2 inline-flex items-center gap-1.5 text-[11px] text-emerald-200/80">
                        <BadgeCheck size={12} /> تم استلام الدفع
                      </p>
                    ) : (
                      <button
                        onClick={() => confirmPayment(d)}
                        disabled={confirmingPay === d.id}
                        className="btn-ghost mt-3 rounded-xl min-h-[40px] flex items-center justify-center gap-2 text-[12px] disabled:opacity-60"
                      >
                        {confirmingPay === d.id ? (
                          <Loader2 size={13} className="animate-spin" />
                        ) : (
                          <Wallet size={13} />
                        )}
                        تأكيد استلام الدفع
                      </button>
                    )}

                    <button
                      onClick={() => openAnswer(d)}
                      className="btn-gold mt-2 rounded-xl min-h-[44px] flex items-center justify-center gap-2 text-[13px] font-bold"
                    >
                      <Pencil size={14} />
                      {isDone(d.status) ? 'تعديل التفسير' : 'كتابة التفسير'}
                    </button>
                  </article>
                )
              })}
            </div>
          )}
        </>
      )}

      {view === 'earnings' && (
        <>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <div className="card p-4">
              <div className="flex items-center gap-2 text-primary/80 text-[11px]">
                <Eye size={12} /> مشاهدات صفحة الانتظار
              </div>
              <p className="font-display text-2xl text-white/95 mt-1 tabular-nums">
                {totals.views.toLocaleString('en-US')}
              </p>
              <p className="text-[10.5px] text-white/35 mt-1">اليوم: {totals.viewsToday}</p>
            </div>
            <div className="card p-4">
              <div className="flex items-center gap-2 text-primary/80 text-[11px]">
                <TrendingUp size={12} /> أرباح الإعلانات (تقديرية)
              </div>
              <p className="font-display text-2xl text-white/95 mt-1 tabular-nums">
                {money(adsRevenue)}
              </p>
              <p className="text-[10.5px] text-white/35 mt-1">
                {totals.views} مشاهدة × {AD_VIEW_RATE_USD} $
              </p>
            </div>
            <div className="card p-4">
              <div className="flex items-center gap-2 text-[#c4b5fd] text-[11px]">
                <Wallet size={12} /> مدفوعات المتجر
              </div>
              <p className="font-display text-2xl text-white/95 mt-1 tabular-nums">
                {money(totals.iban)}
              </p>
            </div>
            <div className="card p-4 border-primary/30">
              <div className="flex items-center gap-2 text-emerald-200/80 text-[11px]">
                <BadgeCheck size={12} /> الإجمالي
              </div>
              <p className="font-display text-2xl text-primary mt-1 tabular-nums">
                {money(adsRevenue + totals.iban)}
              </p>
            </div>
          </div>

          <section className="card p-4 md:p-5">
            <h3 className="font-display text-lg text-white/95 flex items-center gap-2">
              <Eye size={15} className="text-primary" /> أرباح الإعلانات = مشاهدات صفحة الانتظار
            </h3>
            <p className="text-[11.5px] text-white/40 mt-1 leading-relaxed">
              كل مرة يكمل فيها مستخدم عدّاد الـ١٥ ثانية في صفحة الانتظار تُسجّل مشاهدة هنا وتُضاف
              إلى أرباح الإعلانات. القيمة تقديرية بمعدل {AD_VIEW_RATE_USD} $ للمشاهدة، أما الأرباح
              الفعلية فتصلك من حسابك في AdMob.
            </p>
            <div className="grid grid-cols-2 gap-3 mt-3">
              <div className="rounded-xl bg-white/[0.04] border border-white/10 px-3.5 py-3">
                <p className="text-[10.5px] text-white/35">إجمالي المشاهدات</p>
                <p className="font-display text-xl text-white/90 tabular-nums mt-0.5">
                  {totals.views.toLocaleString('en-US')}
                </p>
              </div>
              <div className="rounded-xl bg-white/[0.04] border border-white/10 px-3.5 py-3">
                <p className="text-[10.5px] text-white/35">مشاهدات اليوم</p>
                <p className="font-display text-xl text-white/90 tabular-nums mt-0.5">
                  {totals.viewsToday.toLocaleString('en-US')}
                </p>
              </div>
            </div>
          </section>

          <section className="card p-4 md:p-5">
            <h3 className="font-display text-lg text-white/95">سجل الأرباح</h3>
            {loadingEarnings || loadingViews ? (
              <div className="flex justify-center py-10 text-primary/70">
                <Loader2 className="animate-spin" />
              </div>
            ) : ledger.length === 0 ? (
              <p className="text-white/40 text-[13px] mt-3 leading-relaxed">
                لا حركات بعد. عند مشاهدة إعلان في صفحة الانتظار أو تأكيد دفع حلم ستظهر هنا.
              </p>
            ) : (
              <div className="mt-3 -mx-1 overflow-x-auto">
                <table className="w-full text-[12.5px] min-w-[520px]">
                  <thead>
                    <tr className="text-white/35 text-[11px]">
                      <th className="text-right font-normal pb-2 px-1">التاريخ</th>
                      <th className="text-right font-normal pb-2 px-1">النوع</th>
                      <th className="text-right font-normal pb-2 px-1">المبلغ</th>
                      <th className="text-right font-normal pb-2 px-1">من</th>
                    </tr>
                  </thead>
                  <tbody>
                    {ledger.slice(0, 80).map((e) => (
                      <tr key={e.id} className="border-t border-white/[0.06]">
                        <td className="py-2.5 px-1 text-white/50 whitespace-nowrap">
                          {String(e.at || '').slice(0, 10)}
                        </td>
                        <td className="py-2.5 px-1">
                          <span
                            className={[
                              'inline-flex items-center rounded-full px-2 py-0.5 text-[10.5px] border',
                              e.type === 'ad'
                                ? 'bg-primary/10 border-primary/25 text-primary/90'
                                : 'bg-[#a78bfa]/12 border-[#a78bfa]/30 text-[#c4b5fd]',
                            ].join(' ')}
                          >
                            {e.type === 'ad'
                              ? 'إعلان'
                              : e.type === 'appointment'
                              ? 'موعد مباشر'
                              : 'دفع متجر'}
                          </span>
                        </td>
                        <td className="py-2.5 px-1 text-white/85 tabular-nums">
                          {e.type === 'appointment'
                            ? formatPrice(e.amount, e.currency)
                            : money(e.amount)}
                        </td>
                        <td className="py-2.5 px-1 text-white/60 truncate max-w-[160px]">
                          {e.dreamer || '—'}
                        </td>
                        <td><button onClick={async()=>{try{await db.deleteShared(EARNINGS,e.id,{groupId:GROUP});alert('انحذف')}catch(err){alert(err?.say||err?.message||'خطأ')}}} className="text-red-300">حذف</button></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>

          <section className="card-soft p-4 flex items-start gap-3">
            <span className="w-9 h-9 shrink-0 rounded-full bg-white/5 grid place-items-center">
              <Info size={15} className="text-primary/80" />
            </span>
            <p className="text-[11.5px] text-white/40 leading-relaxed">
              هذا السجل يجمع مشاهدات صفحة الانتظار (وتُحسب قيمتها تقديرياً) مع مشتريات التفسير
              المؤكدة عبر Google Play. أما الأرباح الفعلية فتصلك من AdMob وحساب المطور في Google Play
              مباشرة — التطبيق لا يحتفظ بأموال ولا ينفّذ تحويلات أو سحوبات، فليس فيه رصيد قابل للسحب.
            </p>
          </section>

          <p className="text-[11px] leading-relaxed text-white/28 text-center">{LEGAL_NOTE}</p>
        </>
      )}

      {view === 'live' && <LivePanel onToast={flash} />}

      {view === 'blog' && <BlogPanel onToast={flash} />}

      {view === 'pricing' && <PricingPanel onToast={flash} />}

      {view === 'ads' && <AdsPanel />}

      {editing &&
        createPortal(
          <div
            className="fixed inset-0 z-40 bg-black/65 backdrop-blur-sm flex items-end md:items-center justify-center"
            style={{ height: 'var(--visual-height, 100dvh)' }}
          >
            <div
              className="w-full max-w-xl bg-[#0e1428] border border-primary/20 rounded-t-3xl md:rounded-3xl p-5 md:p-6 overflow-y-auto pb-[calc(env(safe-area-inset-bottom,0px)+1.25rem)]"
              style={{ maxHeight: 'calc(var(--visual-height, 100dvh) - 1.25rem)' }}
            >
              <div className="flex items-start justify-between gap-3">
                <h3 className="font-display text-lg text-primary">تفسير الحلم</h3>
                <button
                  onClick={() => setEditing(null)}
                  className="w-9 h-9 rounded-full bg-white/5 grid place-items-center text-white/60 hover:text-white"
                  aria-label="إغلاق"
                >
                  <X size={16} />
                </button>
              </div>
              <p className="text-[13px] text-white/55 leading-relaxed mt-3 max-h-28 overflow-y-auto whitespace-pre-line bg-white/[0.03] rounded-xl p-3">
                {editing.text}
              </p>
              <button
                onClick={suggestAi}
                disabled={suggesting}
                className="btn-ghost w-full mt-2.5 rounded-xl min-h-[42px] flex items-center justify-center gap-2 text-[12.5px] disabled:opacity-60"
              >
                {suggesting ? (
                  <Loader2 size={14} className="animate-spin" />
                ) : (
                  <Sparkles size={14} />
                )}
                {suggesting ? 'جارٍ الاقتراح…' : 'اقتراح تفسير آلي (يمكنك تعديله)'}
              </button>
              <textarea
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                rows={8}
                placeholder="اكتب التفسير هنا بأسلوب واضح ومطمئن…"
                className="w-full mt-3 resize-none bg-white/[0.04] border border-white/10 rounded-2xl p-3.5 text-[14px] leading-relaxed text-white/90 outline-none focus:border-primary/50"
              />
              {error && (
                <p className="mt-2 text-[12px] text-red-300 bg-red-500/10 border border-red-400/25 rounded-xl px-3 py-2">
                  {error}
                </p>
              )}
              <button
                onClick={sendAnswer}
                disabled={sending}
                className="btn-gold w-full mt-3 rounded-2xl min-h-[52px] flex items-center justify-center gap-2 font-bold disabled:opacity-60"
              >
                {sending ? <Loader2 size={18} className="animate-spin" /> : <Send size={18} />}
                {sending ? 'جارٍ الإرسال…' : 'إرسال التفسير وإشعار صاحب الحلم'}
              </button>
              <p className="mt-2 text-[11px] text-white/30 leading-relaxed">
                يصل الإشعار فقط إذا كان المستخدم قد فعّل الإشعارات وثبّت التطبيق على جهازه.
              </p>
            </div>
          </div>,
          document.getElementById('app-shell') || document.body,
        )}
    </div>
  )
}
