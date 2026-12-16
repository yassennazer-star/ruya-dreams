import { useEffect, useMemo } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import {
  ArrowRight,
  Sparkles,
  GraduationCap,
  Info,
  Zap,
  Clock3,
  UserRound,
  Coins,
  ScanFace,
  Megaphone,
} from 'lucide-react'
import { auth } from '../lib/auth'
import { usePricing } from '../hooks/usePricing'
import { readDraft } from '../hooks/useDraft'
import { LEGAL_NOTE, PACKAGES, formatPrice, formatTrPrice, formatUsdPrice } from '../constants'

const COMPARE_ROWS = [
  {
    key: 'cost',
    label: 'التكلفة',
    icon: Coins,
    ai: 'مجاناً — مقابل مشاهدة إعلان قصير كامل',
    human: 'مأجور — حسب الباقة المختارة',
  },
  {
    key: 'speed',
    label: 'السرعة',
    icon: Zap,
    ai: 'فوراً بعد انتهاء الإعلان',
    human: 'خلال ٢٤ ساعة من تأكيد الدفع',
  },
  {
    key: 'style',
    label: 'الأسلوب',
    icon: Sparkles,
    ai: 'موجز ومطمئن، يشرح الرمز الأساسي',
    human: 'مفصّل خاص بحلمك وظروفك',
  },
  {
    key: 'who',
    label: 'من يفسّر',
    icon: ScanFace,
    ai: 'محرّك آلي مبني على منهج التراث',
    human: 'المفسر نذير ياسين بنفسه',
  },
  {
    key: 'privacy',
    label: 'الخصوصية',
    icon: UserRound,
    ai: 'يبقى في حسابك ولا يطّلع عليه أحد',
    human: 'يقرأه المفسر وحده ليكتب التفسير',
  },
  {
    key: 'limit',
    label: 'عدد المرات',
    icon: Clock3,
    ai: 'كل تفسير يحتاج مشاهدة إعلان واحدة',
    human: 'بلا حدّ — حسب الباقات',
  },
]

function Comparison() {
  return (
    <section className="card p-4 md:p-6 fade-up" style={{ animationDelay: '190ms' }}>
      <h3 className="font-display text-lg md:text-xl text-white/95">قسم المقارنة</h3>
      <p className="text-[12px] text-white/40 mt-1 leading-relaxed">
        الفرق بين التفسير الفوري والتفسير البشري في سطر واحد لكل شيء.
      </p>

      <div className="grid grid-cols-[1fr_1fr] gap-2 mt-4">
        <div className="rounded-xl bg-emerald-400/10 border border-emerald-300/25 px-3 py-2 text-center">
          <p className="text-[11.5px] text-emerald-200/90 font-bold flex items-center justify-center gap-1.5">
            <Sparkles size={12} /> فوري بالذكاء الاصطناعي
          </p>
        </div>
        <div className="rounded-xl bg-[#a78bfa]/12 border border-[#a78bfa]/30 px-3 py-2 text-center">
          <p className="text-[11.5px] text-[#c4b5fd] font-bold flex items-center justify-center gap-1.5">
            <GraduationCap size={12} /> بشري من نذير
          </p>
        </div>
      </div>

      <div className="mt-2 divide-y divide-white/[0.06]">
        {COMPARE_ROWS.map(({ key, label, icon: Icon, ai, human }) => (
          <div key={key} className="py-3">
            <p className="text-[10.5px] text-white/35 flex items-center gap-1.5 mb-1.5">
              <Icon size={11} /> {label}
            </p>
            <div className="grid grid-cols-2 gap-2">
              <p className="text-[12px] text-white/75 leading-relaxed">{ai}</p>
              <p className="text-[12px] text-white/75 leading-relaxed">{human}</p>
            </div>
          </div>
        ))}
      </div>
    </section>
  )
}

export default function Review() {
  const navigate = useNavigate()
  const { pricing } = usePricing()

  const draft = useMemo(() => readDraft(), [])

  useEffect(() => {
    if (!draft) navigate('/', { replace: true })
  }, [draft, navigate])

  if (!draft) return null

  async function startFree() {
    if (!(await ensureAccount())) return
    navigate('/watch')
  }

  async function startHuman() {
    if (!(await ensureAccount())) return
    navigate('/pay')
  }

  /** الحفظ مربوط بالحساب: دخول بضغطة واحدة قبل أول حفظ ليتابع الحلم صاحبه. */
  async function ensureAccount() {
    if (auth.isAuthenticated()) return true
    try {
      const signed = await auth.signIn()
      return !!signed
    } catch {
      return false
    }
  }

  const single = PACKAGES[0]

  return (
    <div className="space-y-5 max-w-3xl">
      <div className="flex items-center justify-between fade-up">
        <Link
          to="/"
          className="inline-flex items-center gap-1.5 text-[13px] text-white/50 hover:text-white/80 min-h-[44px]"
        >
          <ArrowRight size={16} /> تعديل الحلم
        </Link>
      </div>

      <header className="fade-up">
        <h2 className="font-display text-2xl md:text-3xl text-white/95">كيف تريد تفسير حلمك؟</h2>
        <p className="text-white/45 text-[13px] mt-1.5 leading-relaxed">
          حلمك جاهز — اختر تفسيراً فورياً بالذكاء الاصطناعي، أو تفسيراً مفصّلاً من المفسر «نذير».
        </p>
      </header>

      {/* الحلم الحالي */}
      <section className="card p-4 md:p-5 fade-up" style={{ animationDelay: '50ms' }}>
        <div className="flex items-center gap-2 text-[11px] text-white/40">
          حلمك
          {draft.marital && (
            <>
              <span className="text-white/20">•</span>
              <span>{draft.marital}</span>
            </>
          )}
        </div>
        <p className="text-white/80 text-[14px] leading-relaxed mt-2.5 whitespace-pre-line line-clamp-6">
          {draft.text}
        </p>
      </section>

      {/* 1 — الذكاء الاصطناعي */}
      <section
        className="card p-4 md:p-6 fade-up border-emerald-300/25"
        style={{ animationDelay: '100ms' }}
      >
        <div className="flex items-center gap-2 text-[11px] text-emerald-200/80 mb-3">
          <Sparkles size={13} /> تفسير فوري
        </div>
        <button
          onClick={startFree}
          className="btn-green w-full rounded-2xl min-h-[64px] flex items-center justify-center gap-2.5 font-bold text-[15px] px-3"
        >
          <Sparkles size={20} />
          <span className="leading-snug">
            🤖 تفسير فوري بالذكاء الاصطناعي — مقابل إعلان قصير
          </span>
        </button>

        <div className="mt-3 rounded-2xl px-4 py-3 text-[12px] leading-relaxed border bg-primary/[0.07] border-primary/25 text-primary/90 flex items-start gap-2">
          <Megaphone size={14} className="mt-0.5 shrink-0" />
          <span>شاهد إعلاناً قصيراً كاملاً ليُفسَّر حلمك — وكل تفسير يحتاج مشاهدة إعلان واحدة.</span>
        </div>
      </section>

      {/* 2 — المفسر البشري */}
      <section
        className="card p-4 md:p-6 fade-up border-[#a78bfa]/30"
        style={{ animationDelay: '150ms' }}
      >
        <div className="flex items-center gap-2 text-[11px] text-[#c4b5fd]">
          <GraduationCap size={13} /> تفسير بشري
        </div>
        <p className="text-white/50 text-[13px] leading-relaxed mt-2">
          يقرأ المفسر حلمك كاملاً ويكتب تفسيراً مفصّلاً خاصاً بك، ويصلك إشعار لحظة جهوزه — خلال ٢٤
          ساعة.
        </p>
        <button
          onClick={startHuman}
          className="btn-purple w-full mt-4 rounded-2xl min-h-[62px] flex items-center justify-center gap-2.5 font-bold text-[15px] px-3"
        >
          <GraduationCap size={20} />
          <span className="leading-snug">👨‍🏫 تفسير بشري مفصّل من المفسر نذير — مدفوع</span>
        </button>
        <div className="mt-3 rounded-2xl border border-white/10 bg-white/[0.03] p-3">
          <p className="text-[11px] text-white/35 text-center">يبدأ من</p>
          <div className="mt-2 space-y-1">
            <p className="flex items-center justify-between gap-2">
              <span className="text-[10.5px] text-white/30">السعر التركي</span>
              <span className="text-primary text-[12.5px] tabular-nums" dir="ltr">
                {formatTrPrice(single)}
              </span>
            </p>
            <p className="flex items-center justify-between gap-2">
              <span className="text-[10.5px] text-white/30">السعر الدولاري</span>
              <span className="text-primary/85 text-[12.5px] tabular-nums" dir="ltr">
                {formatUsdPrice(single)}
              </span>
            </p>
          </div>
          <p className="mt-2 text-[11px] text-white/32 text-center leading-relaxed">
            مع باقات أوفر داخل صفحة الدفع.
          </p>
        </div>

        {(pricing.callEnabled || pricing.messageEnabled) && (
          <p className="mt-2.5 text-[11.5px] text-white/35 text-center leading-relaxed">
            وتتوفر أيضاً
            {pricing.callEnabled ? (
              <> مكالمة مباشرة بـ {formatPrice(pricing.callPrice, pricing.currency)}</>
            ) : null}
            {pricing.callEnabled && pricing.messageEnabled ? ' و' : ''}
            {pricing.messageEnabled ? (
              <> رسالة تفسير بـ {formatPrice(pricing.messagePrice, pricing.currency)}</>
            ) : null}
            .
          </p>
        )}
      </section>

      <Comparison />

      <p className="text-[11px] text-white/32 flex items-start gap-1.5 leading-relaxed justify-center">
        <Info size={12} className="mt-0.5 shrink-0" />
        لا يُفسَّر الحلم قبل مشاهدة الإعلان كاملاً، وكل تفسير مقابل مشاهدة واحدة.
      </p>

      <p className="text-[11px] leading-relaxed text-white/28 text-center">{LEGAL_NOTE}</p>
    </div>
  )
}
