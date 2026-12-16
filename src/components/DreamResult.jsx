import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { ArrowRight, Sparkles, Share2, Check, BookOpen, RotateCcw } from 'lucide-react'
import { share } from '../lib/share'
import { LEGAL_NOTE } from '../constants'

/** بطاقة التفسير الجاهز — تُستخدم في صفحة الانتظار والسجل. */
export default function DreamResult({ text, marital, interpretation, dreamId }) {
  const navigate = useNavigate()
  const [copied, setCopied] = useState(false)

  async function copyResult() {
    const ok = await share.copy(
      `${interpretation || ''}\n\n— رؤيا | تفسير الأحلام\n${LEGAL_NOTE}`,
    )
    if (ok) {
      setCopied(true)
      setTimeout(() => setCopied(false), 1800)
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <Link
          to="/"
          className="inline-flex items-center gap-1.5 text-[13px] text-white/50 hover:text-white/80 min-h-[44px]"
        >
          <ArrowRight size={16} /> الرئيسية
        </Link>
        <button
          onClick={copyResult}
          className="inline-flex items-center gap-1.5 text-[12px] text-primary/90 border border-primary/30 rounded-full px-3.5 min-h-[38px] hover:bg-primary/10 transition-colors"
        >
          {copied ? <Check size={14} /> : <Share2 size={14} />}
          {copied ? 'تم النسخ' : 'مشاركة'}
        </button>
      </div>

      <section className="card p-5 md:p-6 fade-up border-primary/25">
        <div className="flex items-center gap-2 text-[11px] text-white/40">
          <Sparkles size={12} className="text-primary" /> تفسير فوري بالذكاء الاصطناعي
          {marital && (
            <>
              <span className="text-white/20">•</span>
              <span>{marital}</span>
            </>
          )}
        </div>
        <p className="text-white/60 text-[13px] leading-relaxed mt-3 line-clamp-3 whitespace-pre-line">
          {text}
        </p>
        <div className="gold-line my-4" />
        <p className="text-white/90 text-[15px] leading-loose whitespace-pre-line">
          {interpretation}
        </p>
        <p className="mt-5 text-[11px] leading-relaxed text-white/28">{LEGAL_NOTE}</p>
      </section>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        {dreamId && (
          <Link
            to={'/dream/' + dreamId}
            className="card-soft px-4 min-h-[50px] flex items-center justify-center gap-2 text-[13px] text-white/75 hover:bg-white/[0.07] transition-colors"
          >
            <BookOpen size={15} className="text-primary/80" /> فتح في السجل
          </Link>
        )}
        <button
          onClick={() => {
            navigate('/')
          }}
          className="btn-gold rounded-2xl min-h-[50px] flex items-center justify-center gap-2 font-bold text-[14px]"
        >
          <RotateCcw size={16} /> حلم جديد
        </button>
      </div>

      <p className="text-[11px] leading-relaxed text-white/30 text-center">
        يمكنك طلب تفسير مجاني جديد بعد ٢٤ ساعة من الآن.
      </p>
    </div>
  )
}
