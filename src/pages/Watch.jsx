import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import {
  ArrowRight,
  Loader2,
  PlayCircle,
  Sparkles,
  GraduationCap,
  Megaphone,
  ShieldCheck,
  Info,
  RotateCcw,
} from 'lucide-react'
import { ads } from '../lib/ads'
import { ai } from '../lib/ai'
import { db } from '../lib/db'
import { auth } from '../lib/auth'
import { useSession } from '../hooks/useSession'
import { readDraft, clearDraft } from '../hooks/useDraft'
import { issueAdCredit, consumeAdCredit } from '../hooks/useAdCredit'
import DreamResult from '../components/DreamResult'
import SignInCard from '../components/SignInCard'
import {
  DREAMS,
  AD_VIEWS,
  AD_REWARDED_PLACEMENT,
  AD_BANNER_PLACEMENT,
  LEGAL_NOTE,
} from '../constants'

const newId = () => 'd' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7)
const todayKey = () => new Date().toISOString().slice(0, 10)

// نص البوابة: لا تفسير قبل مشاهدة إعلان كامل
const GATE_MSG = 'شاهد إعلان قصير لتتمكن من تفسير حلمك'

// وضع الاختبار: true = التفسير مجاني بدون إعلان - للمختبرين
// false = التفسير يحتاج إعلان - للنسخة الرسمية على Play
const IS_TEST_VERSION = true;

export default function Watch() {
  const navigate = useNavigate()
  const { user } = useSession()

  const draft = useMemo(() => readDraft(), [])
  // loading | need-signin | ready | no-ads | thinking | done | failed
  const [phase, setPhase] = useState('loading')
  const [adPlaying, setAdPlaying] = useState(false)
  const [result, setResult] = useState(null)
  const [error, setError] = useState('')
  const [bannerOn, setBannerOn] = useState(false)
  const busy = useRef(false)

  // حلم غير موجود؟ عُد للرئيسية
  useEffect(() => {
    if (!draft) navigate('/', { replace: true })
  }, [draft, navigate])

  // هل الإعلانات متاحة في هذه النسخة؟ (نسخة المتجر فقط)
  useEffect(() => {
    let alive = true
    ;(async () => {
      if (!auth.isAuthenticated()) {
        if (alive) setPhase('need-signin')
        return
      }
      // بالنسخة التجريبية: تجاهل فحص الإعلانات وافتح دغري
      if (IS_TEST_VERSION) {
        if (alive) setPhase('ready')
        return
      }
      let status = null
      try {
        status = await ads.status()
      } catch {}
      if (!alive) return
      setPhase(status && status.available ? 'ready' : 'no-ads')
    })()
    return () => {
      alive = false
    }
  }, [user?.id])

  // بانر في نسخة المتجر (لا يظهر في الويب)
  useEffect(() => {
    let alive = true
    ads
      .banner(AD_BANNER_PLACEMENT)
      .then((shown) => {
        if (alive) setBannerOn(!!shown)
      })
      .catch(() => {})
    return () => {
      alive = false
      ads.removeBanner().catch(() => {})
    }
  }, [])

  /** يفسّر الحلم بعد التحقق من رصيد المشاهدة — لا شيء غيره يفتح التفسير. */
  const interpret = useCallback(async () => {
    if (!draft) return
    if (busy.current) return

    const current = auth.getCurrentUser() || user
    if (!current) {
      setPhase('need-signin')
      return
    }

    // بوابة التحقق: رصيد مشاهدة واحد صالح لهذا الحلم، يُستهلك الآن مرة واحدة
    if (!consumeAdCredit(draft.text)) {
      setError(GATE_MSG)
      setPhase('ready')
      return
    }

    busy.current = true
    setPhase('thinking')
    setError('')
    try {
      const prompt = `أنت مفسر أحلام مسلم، وستكتب تفسيراً كاملاً ومفصّلاً لحلم بلغته العربية.

الحلم: «${draft.text.trim()}»
الحالة الاجتماعية: «${draft.marital || 'غير محددة'}»

اكتب التفسير بهذا الشكل:
- عنوان قصير يلخّص رمز الحلم الأساسي (بدون كلمة "عنوان:").
- فقرة تشرح الرموز الأساسية في الحلم ومعانيها في التراث الإسلامي لتفسير الأحلام، مع ربط كل رمز بما ورد في الحلم حرفياً.
- فقرة عن دلالة الحلم لحالة صاحب الحلم الاجتماعية المذكورة.
- فقرة عن الجانب النفسي وما يعيشه صاحب الحلم هذه الأيام.
- ٢ إلى ٤ نقاط عملية قصيرة يستفيد منها صاحب الحلم.
- سطر أخير يبدأ بـ "خلاصة:" فيه جملة مطمئنة واحدة.

اكتب بالعربية الفصحى، بأسلوب دافئ وواضح، في نحو ٣٥٠ كلمة. لا تدّعِ معرفة الغيب، ولا تذكر أنك ذكاء اصطناعي، ولا تطلب معلومات إضافية.`

      const res = await ai.run(prompt)
      const interpretation = (res?.text || '').trim()
      if (!interpretation) throw new Error('EMPTY')

      const id = newId()
      const submittedAt = new Date().toISOString()
      await db.insert(
        DREAMS,
        {
          text: draft.text.trim(),
          marital: draft.marital || '',
          kind: 'ai',
          status: 'interpreted',
          interpretation,
          userId: current.id,
          submittedAt,
        },
        id,
      )

      // تسجيل مشاهدة إعلان المكافأة في سجل الأرباح
      try {
        await db.insertShared(
          AD_VIEWS,
          {
            userId: current.id,
            dreamId: id,
            kind: 'rewarded',
            seconds: 0,
            day: todayKey(),
            at: submittedAt,
          },
          undefined,
        )
      } catch {}

      setResult({ id, interpretation, text: draft.text.trim(), marital: draft.marital || '' })
      setPhase('done')
      clearDraft()
    } catch (e) {
      // لم يُقدَّم تفسير: نُعيد رصيد المشاهدة كي لا يخسرها المستخدم بلا مقابل
      issueAdCredit(draft.text)
      setError(e?.say || 'تعذّر إتمام التفسير الآن. حاول مرة أخرى.')
      setPhase('failed')
    } finally {
      busy.current = false
    }
  }, [draft, user])

  /** يشغّل إعلان المكافأة، ولا يفسّر إلا إذا وصل للنهاية فعلاً. */
  async function watchAd() {
    if (!draft || adPlaying || phase === 'thinking') return

    // بالنسخة التجريبية: فسّر دغري بدون إعلان
    if (IS_TEST_VERSION) {
      issueAdCredit(draft.text)
      interpret()
      return
    }

    setAdPlaying(true)
    setError('')
    let reward = null
    try {
      reward = await ads.rewarded(AD_REWARDED_PLACEMENT)
    } catch {
      reward = null
    }
    setAdPlaying(false)

    if (!reward) {
      // لم تُكمل المشاهدة (أو أُغلق الإعلان مبكراً) — لا تفسير
      setPhase('ready')
      setError(`${GATE_MSG} — يجب إكمال الإعلان حتى النهاية.`)
      return
    }

    // مشاهد معتمدة: رصيد واحد ثم تفسير فوري بلا انتظار
    issueAdCredit(draft.text)
    interpret()
  }

  if (!draft) return null

  if (phase === 'need-signin') {
    return (
      <div className="space-y-4 max-w-2xl">
        <Link
          to="/"
          className="inline-flex items-center gap-1.5 text-[13px] text-white/50 hover:text-white/80 min-h-[44px]"
        >
          <ArrowRight size={16} /> الرئيسية
        </Link>
        <SignInCard
          title="سجّل الدخول ليُحفظ حلمك"
          note="دخول بضغطة واحدة: بريدك الإلكتروني، أو Google، أو Apple."
          footnote="حلمك مكتوب ومحفوظ هنا — بعد الدخول يُحفظ التفسير في سجلك ويظهر على كل أجهزتك."
        />
      </div>
    )
  }

  if (phase === 'done' && result) {
    return (
      <div className="max-w-2xl">
        <DreamResult
          text={result.text}
          marital={result.marital}
          interpretation={result.interpretation}
          dreamId={result.id}
        />
      </div>
    )
  }

  const thinking = phase === 'thinking'
  const blocked = phase === 'no-ads'

  return (
    <div className="max-w-2xl space-y-4">
      <div className="flex items-center justify-between fade-up">
        <Link
          to="/review"
          className="inline-flex items-center gap-1.5 text-[13px] text-white/50 hover:text-white/80 min-h-[44px]"
        >
          <ArrowRight size={16} /> رجوع
        </Link>
        <span className="text-[11px] text-white/35">تفسير فوري بالذكاء الاصطناعي</span>
      </div>

      <header className="fade-up">
        <h2 className="font-display text-2xl md:text-3xl text-white/95">
          {thinking ? 'جارٍ تفسير حلمك…' : IS_TEST_VERSION ? 'تفسير مجاني - نسخة تجريبية' : 'خطوة واحدة قبل التفسير'}
        </h2>
        <p className="text-white/45 text-[13px] mt-1.5 leading-relaxed">
          {thinking
            ? 'يُكتب لك تفسير كامل ومفصّل — لحظات فقط.'
            : IS_TEST_VERSION
            ? 'نسخة الاختبار المغلق: التفسير مجاني بدون إعلان.'
            : 'التفسير الآلي مجاني مقابل مشاهدة إعلان قصير كامل. كل تفسير يحتاج مشاهدة واحدة.'}
        </p>
      </header>

      {/* حلمك */}
      <section className="card p-4 md:p-5 fade-up" style={{ animationDelay: '40ms' }}>
        <div className="flex items-center gap-2 text-[11px] text-white/40">
          حلمك
          {draft.marital && (
            <>
              <span className="text-white/20">•</span>
              <span>{draft.marital}</span>
            </>
          )}
        </div>
        <p className="text-white/80 text-[13.5px] leading-relaxed mt-2 line-clamp-4 whitespace-pre-line">
          {draft.text}
        </p>
      </section>

      {/* بوابة المشاهدة */}
      <section className="card p-5 md:p-6 fade-up" style={{ animationDelay: '90ms' }}>
        {thinking ? (
          <div className="flex flex-col items-center py-6">
            <div className="w-16 h-16 rounded-full bg-primary/10 border border-primary/25 grid place-items-center">
              <Loader2 size={26} className="animate-spin text-primary" />
            </div>
            <p className="text-[13px] text-white/60 mt-4 text-center leading-relaxed">
              يُفسَّر حلمك الآن — التفسير الكامل يظهر بعد لحظات.
            </p>
            <div className="mt-3 flex items-center gap-1.5 text-[11px] text-primary/70">
              <Sparkles size={12} /> {IS_TEST_VERSION ? 'نسخة تجريبية مجانية' : 'تم تأكيد مشاهدة الإعلان'}
            </div>
          </div>
        ) : blocked ? (
          <div className="text-center py-2">
            <div className="w-14 h-14 mx-auto rounded-full bg-amber-300/10 border border-amber-300/25 grid place-items-center">
              <Megaphone size={22} className="text-amber-200" />
            </div>
            <h3 className="font-display text-xl text-white/95 mt-3">{GATE_MSG}</h3>
            <p className="text-[12.5px] text-white/50 mt-2 leading-relaxed">
              لكن هذه النسخة (نسخة الويب) لا تعرض إعلانات، ولا يوجد إعلان يمكن مشاهدته فيها — لذلك
              لا نمنح تفسيراً بلا مشاهدة. الإعلان المكافأة يعمل في نسخة Google Play / App Store بعد
              إضافة معرّفات AdMob وبناء نسخة المتجر.
            </p>
            <button
              onClick={() => navigate('/pay')}
              className="btn-purple w-full mt-4 rounded-2xl min-h-[56px] flex items-center justify-center gap-2.5 font-bold text-[14.5px] px-3"
            >
              <GraduationCap size={19} /> التفسير البشري المدفوع من المفسر
            </button>
            <button
              onClick={() => navigate('/dreams')}
              className="card-soft w-full mt-2.5 px-4 min-h-[48px] flex items-center justify-center text-[13px] text-white/70"
            >
              سجل أحلامي
            </button>
          </div>
        ) : (
          <div className="text-center">
            <div className="w-14 h-14 mx-auto rounded-full bg-primary/10 border border-primary/25 grid place-items-center">
              <Megaphone size={22} className="text-primary" />
            </div>
            <h3 className="font-display text-xl text-white/95 mt-3">{IS_TEST_VERSION ? 'فسّر حلمك مجاناً' : GATE_MSG}</h3>
            <p className="text-[12.5px] text-white/45 mt-2 leading-relaxed">
              {IS_TEST_VERSION
                ? 'اضغط الزر وسيصلك التفسير الكامل فوراً، بدون إعلان في النسخة التجريبية.'
                : 'إعلان قصير واحد يفتح لك تفسيراً كاملاً ومفصّلاً لحلمك. إن أغلقته قبل نهايته لن يُفسَّر الحلم، وتحتاج مشاهدته من جديد.'}
            </p>

            {error && (
              <p className="mt-3 rounded-xl px-3.5 py-2.5 text-[12px] leading-relaxed bg-amber-300/10 border border-amber-300/30 text-amber-100">
                {error}
              </p>
            )}

            <button
              onClick={watchAd}
              disabled={adPlaying}
              className="btn-green w-full mt-4 rounded-2xl min-h-[58px] flex items-center justify-center gap-2.5 font-bold text-[15px] disabled:opacity-60 px-3"
            >
              {adPlaying ? (
                <>
                  <Loader2 size={19} className="animate-spin" /> جارٍ عرض الإعلان…
                </>
              ) : (
                <>
                  <PlayCircle size={20} /> {IS_TEST_VERSION ? 'فسّر حلمي مجاناً' : 'شاهد الإعلان وفسّر حلمي'}
                </>
              )}
            </button>

            {phase === 'failed' && (
              <button
                onClick={interpret}
                className="btn-ghost w-full mt-2.5 rounded-xl min-h-[46px] flex items-center justify-center gap-2 text-[12.5px]"
              >
                <RotateCcw size={14} /> إعادة محاولة التفسير (مشاهدتك محفوظة)
              </button>
            )}

            <p className="mt-3 inline-flex items-center justify-center gap-1.5 text-[11px] text-white/30">
              <ShieldCheck size={12} /> {IS_TEST_VERSION ? 'نسخة الاختبار المغلق - مجاني' : 'لا يُفسَّر الحلم قبل اكتمال الإعلان'}
            </p>
          </div>
        )}
      </section>

      {bannerOn && (
        <section className="fade-up rounded-2xl border border-primary/20 bg-white/[0.03] min-h-[80px] grid place-items-center">
          <span className="text-[10px] tracking-widest text-white/25 py-2">إعلان</span>
        </section>
      )}

      <p className="text-[11px] text-white/30 leading-relaxed flex items-start gap-1.5">
        <Info size={12} className="mt-0.5 shrink-0" />
        {IS_TEST_VERSION
          ? 'نسخة الاختبار المغلق: التفسير مجاني بدون إعلان.'
          : 'كل تفسير آلي يحتاج مشاهدة إعلان واحدة. محاولة استخدام مشاهدة واحدة لتفسيرين مرفوضة، وسيُطلب منك مشاهدة الإعلان مرة أخرى.'}
      </p>

      <p className="text-[11px] leading-relaxed text-white/28 text-center">{LEGAL_NOTE}</p>
    </div>
  )
}
