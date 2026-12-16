import { useState } from 'react'
import { Loader2, Sparkles, Mail, Apple, ShieldCheck, Lock } from 'lucide-react'
import { auth } from '../lib/auth'

function GoogleMark() {
  return (
    <span className="w-5 h-5 rounded-full bg-white grid place-items-center text-[12px] font-bold text-[#4285F4] leading-none">
      G
    </span>
  )
}

/**
 * دخول بضغطة واحدة: نافذة الحساب المدمجة (بريد، Google، Apple) — لا نماذج يدوية.
 * يُستخدم في أعلى الصفحات وفي أماكن الحفظ حتى يُربط الحلم بالحساب فعلياً.
 */
export default function SignInCard({
  compact = false,
  title = 'سجّل الدخول بضغطة واحدة',
  note = 'بالبريد الإلكتروني، أو Google، أو Apple — كلها في نافذة واحدة.',
  footnote = 'بعد الدخول يُحفظ كل حلم على حسابك، فتجد سجلك كاملاً على أي جهاز.',
  className = '',
}) {
  const [busy, setBusy] = useState(false)

  async function signIn() {
    setBusy(true)
    try {
      await auth.signIn()
    } catch {
      /* النافذة تعرض أخطاءها بنفسها */
    } finally {
      setBusy(false)
    }
  }

  if (compact) {
    return (
      <div className={`card-soft px-4 py-3 flex items-center gap-3 ${className}`}>
        <span className="w-9 h-9 shrink-0 rounded-full bg-primary/15 grid place-items-center">
          <Lock size={15} className="text-primary" />
        </span>
        <div className="flex-1 min-w-0">
          <p className="text-[12.5px] text-white/85 leading-snug">{title}</p>
          <p className="text-[11px] text-white/40 leading-snug mt-0.5">{note}</p>
        </div>
        <button
          onClick={signIn}
          disabled={busy}
          className="btn-gold rounded-full px-4 min-h-[40px] text-[12.5px] font-bold shrink-0 inline-flex items-center gap-1.5 disabled:opacity-60"
        >
          {busy ? <Loader2 size={14} className="animate-spin" /> : null}
          الدخول
        </button>
      </div>
    )
  }

  return (
    <section className={`card p-5 md:p-6 fade-up ${className}`}>
      <div className="flex items-center gap-2 text-[11px] text-primary/85">
        <Lock size={13} /> حسابك يحفظ أحلامك
      </div>
      <h3 className="font-display text-xl md:text-2xl text-white/95 mt-2">{title}</h3>
      <p className="text-white/45 text-[12.5px] leading-relaxed mt-1.5">{note}</p>

      <button
        onClick={signIn}
        disabled={busy}
        className="btn-gold w-full mt-4 rounded-2xl min-h-[54px] flex items-center justify-center gap-2 font-bold text-[15px] disabled:opacity-60"
      >
        {busy ? <Loader2 size={18} className="animate-spin" /> : <Sparkles size={18} />}
        الدخول أو إنشاء حساب
      </button>

      <div className="mt-3 flex flex-wrap items-center justify-center gap-2 text-[11px] text-white/40">
        <span className="flex items-center gap-1.5 rounded-full border border-white/10 bg-white/[0.04] px-2.5 py-1">
          <GoogleMark /> Google
        </span>
        <span className="flex items-center gap-1.5 rounded-full border border-white/10 bg-white/[0.04] px-2.5 py-1">
          <Apple size={12} /> Apple
        </span>
        <span className="flex items-center gap-1.5 rounded-full border border-white/10 bg-white/[0.04] px-2.5 py-1">
          <Mail size={12} /> البريد
        </span>
      </div>

      <p className="mt-3 flex items-start gap-1.5 text-[11px] text-white/32 leading-relaxed">
        <ShieldCheck size={12} className="mt-0.5 shrink-0" />
        {footnote}
      </p>
    </section>
  )
}
