import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { ArrowLeft, Eraser, Moon, Sparkles, Lock, Target, Clock } from 'lucide-react'
import { useSession } from '../hooks/useSession'
import { auth } from '../lib/auth'
import { readDraft, writeDraft } from '../hooks/useDraft'
import { usePricing } from '../hooks/usePricing'
import RateExpert from '../components/RateExpert'
import SignInCard from '../components/SignInCard'
import { MARITAL_STATUSES, formatPrice, EXPERT_NAME } from '../constants'

export default function Home() {
  const navigate = useNavigate()
  const { user } = useSession()

  const { pricing } = usePricing()
  const saved = readDraft()
  const [text, setText] = useState(saved?.text || '')
  const [marital, setMarital] = useState(saved?.marital || '')

  // السعر المعروض في صندوق الحجز يأتي من إعدادات التسعير التي يضبطها المفسر
  const bookingOn = pricing.callEnabled || pricing.messageEnabled
  const bookingPrice = pricing.messageEnabled ? pricing.messagePrice : pricing.callPrice

  const ready = text.trim().length >= 12

  // keep the draft on the device so a refresh never loses what was typed
  useEffect(() => {
    if (text.trim()) writeDraft({ text, marital })
  }, [text, marital])

  async function next() {
    if (!ready) return
    writeDraft({ text, marital })
    // الحفظ مربوط بالحساب: نسجّل الدخول قبل أول حفظ ليتابع الحلم صاحبه على كل الأجهزة
    if (!auth.isAuthenticated()) {
      try {
        const signed = await auth.signIn()
        if (!signed) return
      } catch {
        return
      }
    }
    navigate('/review')
  }

  return (
    <div className="space-y-5">
      <section className="fade-up">
        <p className="text-primary/80 text-xs md:text-sm mb-1">بسم الله نبدأ</p>
        <h2 className="font-display text-2xl md:text-4xl text-white/95 leading-snug">
          ما الذي رأيته في منامك؟
        </h2>
        <p className="text-white/45 text-sm mt-2 leading-relaxed">
          اكتب حلمك بتفاصيله، واختر حالتك الاجتماعية — ثم اختر طريقك إلى التفسير.
        </p>
      </section>

      {!user && (
        <SignInCard
          compact
          title="أحلامك على حسابك"
          note="سجّل الدخول لتبقى أحلامك معك على كل جهاز."
          className="fade-up"
        />
      )}

      <section className="card p-4 md:p-6 fade-up" style={{ animationDelay: '60ms' }}>
        <label className="block text-xs text-white/50 mb-2">تفاصيل الحلم</label>
        <textarea
          value={text}
          onChange={(e) => setText(e.target.value)}
          rows={7}
          placeholder="مثال: رأيت أنني أمشي في شارع واسع تحت سماء صافية، ثم وجدت باباً خشبياً قديماً فتحته فدخلت حديقة مليئة بالماء…"
          className="w-full resize-none bg-white/[0.04] border border-white/10 rounded-2xl p-3.5 text-[15px] leading-relaxed text-white/90 outline-none focus:border-primary/50 focus:bg-white/[0.06] transition-colors"
        />

        <div className="flex items-center justify-between mt-2">
          <span className="text-[11px] text-white/30">{text.trim().length} حرفاً</span>
          {text.length > 0 && (
            <button
              onClick={() => setText('')}
              className="inline-flex items-center gap-1 text-[11px] text-white/40 hover:text-white/70 min-h-[32px]"
            >
              <Eraser size={12} /> مسح
            </button>
          )}
        </div>

        <div className="mt-5">
          <p className="text-xs text-white/50 mb-2.5">الحالة الاجتماعية</p>
          <div className="flex flex-wrap gap-2">
            {MARITAL_STATUSES.map((m) => {
              const active = marital === m
              return (
                <button
                  key={m}
                  onClick={() => setMarital(active ? '' : m)}
                  className={[
                    'px-3.5 py-2 rounded-full text-[13px] border transition-all min-h-[40px]',
                    active
                      ? 'bg-primary text-[#0b1024] border-primary font-semibold'
                      : 'bg-white/[0.04] border-white/10 text-white/60 hover:border-primary/40 hover:text-white/85',
                  ].join(' ')}
                >
                  {m}
                </button>
              )
            })}
          </div>
        </div>

        <button
          onClick={next}
          disabled={!ready}
          className="btn-gold w-full mt-6 rounded-2xl min-h-[54px] flex items-center justify-center gap-2 font-bold text-[15px] disabled:opacity-45"
        >
          <Sparkles size={18} />
          اختر طريقة التفسير
          <ArrowLeft size={17} />
        </button>
        {!ready && (
          <p className="mt-2.5 text-[11px] text-white/30 text-center">
            اكتب ١٢ حرفاً على الأقل ليبدأ التفسير.
          </p>
        )}
      </section>

      {bookingOn && (
        <section
          className="fade-up rounded-3xl border-2 border-dashed p-4 md:p-5 text-center"
          style={{
            animationDelay: '100ms',
            borderColor: 'rgba(226, 194, 122, 0.5)',
            background:
              'linear-gradient(180deg, rgba(226, 194, 122, 0.11), rgba(226, 194, 122, 0.03))',
          }}
        >
          <p className="flex items-center justify-center gap-1.5 text-[14px] md:text-[15px] font-bold text-primary mb-3">
            <Target size={16} /> لتفسير أقرب للحقيقة
          </p>
          <button
            onClick={() => navigate('/payment')}
            className="btn-gold rounded-full px-6 min-h-[50px] inline-flex items-center justify-center gap-2 font-bold text-[14px] md:text-[15px]"
          >
            احجز مع المفسر المعتمد — {formatPrice(bookingPrice, pricing.currency)}
            <Clock size={16} />
          </button>
          <p className="text-[11px] text-white/40 mt-2.5 leading-relaxed">
            يقرأ حلمك {EXPERT_NAME} بنفسه ويكتب لك التفسير — ويصلك في سجل أحلامك.
          </p>
        </section>
      )}

      <section
        className="card-soft p-4 flex items-start gap-3 fade-up"
        style={{ animationDelay: '120ms' }}
      >
        <span className="w-10 h-10 shrink-0 rounded-full bg-primary/12 grid place-items-center">
          <Lock size={16} className="text-primary" />
        </span>
        <p className="text-[12px] text-white/45 leading-relaxed">
          حلمك يبقى خاصاً بك — لا يراه غيرك، ولا يطّلع عليه المفسر إلا إذا اخترت طلب تفسير بشري.
        </p>
      </section>

      <div className="flex gap-3 fade-up" style={{ animationDelay: '160ms' }}>
        <Link
          to="/dreams"
          className="flex-1 card-soft px-4 min-h-[48px] flex items-center justify-center gap-2 text-[13px] text-white/70 hover:bg-white/[0.07] transition-colors"
        >
          <Moon size={15} className="text-primary/80" />
          سجل أحلامي
        </Link>
      </div>

      <RateExpert />
    </div>
  )
}
