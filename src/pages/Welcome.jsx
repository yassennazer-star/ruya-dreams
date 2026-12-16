import { useState } from 'react'
import { Moon, Sparkles, Loader2, UserRound, ShieldCheck } from 'lucide-react'
import { auth } from '../lib/auth'
import { HERO_IMG, LEGAL_NOTE } from '../constants'

export default function Welcome({ onGuest }) {
  const [busy, setBusy] = useState(false)

  async function signIn() {
    setBusy(true)
    try {
      await auth.signIn()
    } catch {
      /* modal handles its own errors */
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="h-full overflow-y-auto night-bg">
      <div className="relative min-h-full flex flex-col pt-[env(safe-area-inset-top)] pb-[calc(env(safe-area-inset-bottom,0px)+1.5rem)]">
        {/* hero */}
        <div className="absolute inset-0 overflow-hidden pointer-events-none">
          <img
            src={HERO_IMG}
            alt=""
            className="w-full h-full object-cover opacity-45"
            onError={(e) => {
              e.currentTarget.style.display = 'none'
            }}
          />
          <div className="absolute inset-0 bg-gradient-to-b from-[#080c1a]/40 via-[#080c1a]/80 to-[#080c1a]" />
        </div>

        <div className="relative flex-1 flex flex-col items-center justify-center px-6 py-10 text-center max-w-lg mx-auto w-full">
          <div className="fade-up relative">
            <div className="w-20 h-20 mx-auto rounded-full bg-primary/12 border border-primary/30 grid place-items-center backdrop-blur-sm">
              <Moon size={34} className="text-primary" strokeWidth={1.4} />
            </div>
            <span className="absolute top-1 right-1 w-2 h-2 rounded-full bg-primary twinkle" />
          </div>

          <h1
            className="fade-up font-display text-6xl md:text-7xl text-primary mt-6 tracking-tight"
            style={{ animationDelay: '80ms' }}
          >
            رؤيا
          </h1>
          <div className="gold-line w-28 my-4 fade-up" style={{ animationDelay: '140ms' }} />
          <p
            className="fade-up text-white/60 text-[15px] leading-relaxed"
            style={{ animationDelay: '200ms' }}
          >
            اكتب حلمك، واختر حالتك الاجتماعية، ودع الرموز تتكشّف — تفسير فوري بالذكاء الاصطناعي،
            أو تفسير مفصّل من مفسر خبير.
          </p>

          <div className="w-full mt-9 space-y-3 fade-up" style={{ animationDelay: '280ms' }}>
            <button
              onClick={signIn}
              disabled={busy}
              className="btn-gold w-full rounded-2xl min-h-[54px] flex items-center justify-center gap-2 font-bold text-[15px] disabled:opacity-60"
            >
              {busy ? <Loader2 size={18} className="animate-spin" /> : <Sparkles size={18} />}
              الدخول بضغطة واحدة
            </button>
            <p className="text-[11px] text-white/35 leading-relaxed">
              بالبريد الإلكتروني، أو بحساب Google، أو بحساب Apple — وتُحفظ أحلامك على حسابك
              فتجدها على كل أجهزتك.
            </p>

            <button
              onClick={onGuest}
              className="btn-ghost w-full rounded-2xl min-h-[52px] flex items-center justify-center gap-2 font-medium text-[14px]"
            >
              <UserRound size={17} />
              تصفّح بدون حساب
            </button>
            <p className="text-[10.5px] text-white/28 leading-relaxed">
              بدون حساب يبقى الحلم على هذا الجهاز فقط — ولن يظهر لك سجلك على جهاز آخر.
            </p>
          </div>

          <div
            className="fade-up mt-9 flex items-center gap-5 text-[11px] text-white/35"
            style={{ animationDelay: '340ms' }}
          >
            <span className="flex items-center gap-1.5">
              <ShieldCheck size={12} /> سجل خاص بك
            </span>
            <span className="w-1 h-1 rounded-full bg-white/20" />
            <span className="flex items-center gap-1.5">
              <Sparkles size={12} /> تفسير خلال ثوانٍ
            </span>
          </div>
        </div>

        <p className="relative px-6 text-[11px] leading-relaxed text-white/28 text-center max-w-md mx-auto">
          {LEGAL_NOTE}
        </p>
      </div>
    </div>
  )
}
