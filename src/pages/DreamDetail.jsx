import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import {
  ArrowRight,
  Clock3,
  Sparkles,
  Share2,
  Copy,
  Check,
  Loader2,
  Moon,
  Quote,
} from 'lucide-react'
import { db } from '../lib/db'
import { DREAMS, STATUS_LABEL, LEGAL_NOTE, EXPERT_NAME } from '../constants'

function elapsedLabel(iso) {
  if (!iso) return ''
  const ms = Date.now() - new Date(iso).getTime()
  if (!Number.isFinite(ms) || ms < 0) return ''
  const h = Math.floor(ms / 3600000)
  if (h < 1) return 'قبل قليل'
  if (h < 24) return `مضى ${h} ساعة`
  return `مضى ${Math.floor(h / 24)} يوم`
}

export default function DreamDetail() {
  const { id } = useParams()
  const navigate = useNavigate()
  const [dream, setDream] = useState(null)
  const [loading, setLoading] = useState(true)
  const [copied, setCopied] = useState(false)

  useEffect(() => {
    let alive = true
    setLoading(true)
    ;(async () => {
      let row = null
      try {
        row = await db.get(DREAMS, id)
      } catch {}
      if (!row) {
        try {
          row = await db.getShared(DREAMS, id)
        } catch {}
      }
      return row
    })()
      .then((row) => {
        if (alive) setDream(row)
      })
      .catch(() => {})
      .finally(() => {
        if (alive) setLoading(false)
      })
    return () => {
      alive = false
    }
  }, [id])

  async function share(text) {
    const body = `${text}\n\n— رؤيا | تفسير الأحلام\n${LEGAL_NOTE}`
    try {
      if (navigator.share) {
        await navigator.share({ title: 'تفسير حلمي — رؤيا', text: body })
        return
      }
      await navigator.clipboard.writeText(body)
      setCopied(true)
      setTimeout(() => setCopied(false), 1800)
    } catch {}
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center py-24 text-primary/70">
        <Loader2 className="animate-spin" />
      </div>
    )
  }

  if (!dream) {
    return (
      <div className="card p-10 text-center">
        <div className="w-16 h-16 mx-auto rounded-full bg-primary/10 border border-primary/25 grid place-items-center">
          <Moon size={26} className="text-primary" />
        </div>
        <h3 className="font-display text-xl text-white/90 mt-4">لم نجد هذا الحلم</h3>
        <p className="text-white/40 text-[13px] mt-2">
          قد يكون محفوظاً على جهاز آخر. تصفح سجل أحلامك.
        </p>
        <button
          onClick={() => navigate('/dreams')}
          className="btn-gold mt-5 rounded-full px-6 min-h-[46px] font-bold text-[13px]"
        >
          سجل الأحلام
        </button>
      </div>
    )
  }

  const done = dream.status === 'interpreted' || dream.status === 'done'

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <Link
          to="/dreams"
          className="inline-flex items-center gap-1.5 text-[13px] text-white/50 hover:text-white/80 min-h-[44px]"
        >
          <ArrowRight size={16} /> سجل الأحلام
        </Link>
        {done && (
          <button
            onClick={() => share(dream.interpretation || dream.text)}
            className="inline-flex items-center gap-1.5 text-[12px] text-primary/90 border border-primary/30 rounded-full px-3.5 min-h-[38px] hover:bg-primary/10 transition-colors"
          >
            {copied ? <Check size={14} /> : <Share2 size={14} />}
            {copied ? 'تم النسخ' : 'مشاركة'}
          </button>
        )}
      </div>

      {/* the dream */}
      <section className="card p-5 md:p-6 fade-up">
        <div className="flex items-center gap-2 text-[11px] text-white/40">
          <Moon size={12} className="text-primary" />
          حلمك
          {dream.marital && (
            <>
              <span className="text-white/20">•</span>
              <span>{dream.marital}</span>
            </>
          )}
          <span className="text-white/20">•</span>
          <span>{dream.kind === 'expert' ? 'طلب مفسر خبير' : 'تفسير آلي'}</span>
        </div>
        <p className="text-white/85 text-[15px] leading-loose mt-3 whitespace-pre-line">
          {dream.text}
        </p>
      </section>

      {/* interpretation */}
      {done ? (
        <section
          className="card p-5 md:p-6 fade-up border-primary/25"
          style={{ animationDelay: '80ms' }}
        >
          <div className="flex items-center justify-between">
            <h3 className="font-display text-xl text-primary flex items-center gap-2">
              <Quote size={16} /> التفسير
            </h3>
            <span className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] border bg-emerald-400/10 border-emerald-300/25 text-emerald-200/90">
              <Sparkles size={11} /> {STATUS_LABEL[dream.status]}
            </span>
          </div>
          <div className="gold-line my-4" />
          <p className="text-white/85 text-[15px] leading-loose whitespace-pre-line">
            {dream.interpretation}
          </p>
          <p className="mt-5 text-[11px] leading-relaxed text-white/28">{LEGAL_NOTE}</p>
        </section>
      ) : (
        <section
          className="card p-5 md:p-6 fade-up border-amber-300/20"
          style={{ animationDelay: '80ms' }}
        >
          <div className="flex items-start gap-3">
            <span className="w-11 h-11 shrink-0 rounded-full bg-amber-300/10 border border-amber-300/25 grid place-items-center">
              <Clock3 size={18} className="text-amber-200/90" />
            </span>
            <div>
              <h3 className="font-display text-lg text-white/95">
                {STATUS_LABEL[dream.status] || 'قيد المراجعة'}
              </h3>
              <p className="text-white/45 text-[13px] mt-1 leading-relaxed">
                حلمك وصل إلى المفسر. الرد المتوقع خلال ٢٤ ساعة، وسيصلك إشعار فوري لحظة جهوزه — ثم
                يظهر التفسير في هذه الشاشة.
              </p>
            </div>
          </div>

          <div className="mt-4 flex items-center gap-2">
            <div className="h-1.5 flex-1 rounded-full bg-white/10 overflow-hidden">
              <div className="h-full w-1/3 rounded-full bg-amber-300/50 twinkle" />
            </div>
            <span className="text-[11px] text-white/30">
              {elapsedLabel(dream.submittedAt || dream.createdAt) || 'بانتظار المفسر'}
            </span>
          </div>

          {dream.kind === 'expert' && (
            <p className="mt-4 rounded-xl border border-white/10 bg-white/[0.03] px-3.5 py-3 text-[11.5px] text-white/45 leading-relaxed">
              طلبك عند المفسر {EXPERT_NAME} — يتحقق من وصول المبلغ ثم يكتب التفسير ويصلك إشعار
              فوري لحظة جهوزه.
            </p>
          )}

          <p className="mt-3 text-[11px] text-white/30 leading-relaxed">
            إن طال الانتظار يصلك إشعار عند جهوز التفسير، ويظهر في هذه الشاشة مباشرة.
          </p>
        </section>
      )}

      {done && (
        <button
          onClick={() => share(dream.interpretation || '')}
          className="w-full card-soft px-4 py-3 flex items-center justify-center gap-2 text-[13px] text-white/70 hover:bg-white/[0.07] transition-colors"
        >
          {copied ? <Check size={15} /> : <Copy size={15} />}
          {copied ? 'تم نسخ التفسير' : 'نسخ التفسير ومشاركته'}
        </button>
      )}
    </div>
  )
}
