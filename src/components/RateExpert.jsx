import { useMemo, useState } from 'react'
import { createPortal } from 'react-dom'
import { Star, Loader2, X, Check, ExternalLink, Heart } from 'lucide-react'
import { db } from '../lib/db'
import { useLiveShared } from '../lib/useLive'
import { useSession } from '../hooks/useSession'
import { REVIEWS, GROUP, EXPERT_NAME, playStoreUrl } from '../constants'

const RATER_KEY = 'ruya_rater_id'

function raterKey(user) {
  if (user?.id) return 'rv-' + user.id
  try {
    let g = localStorage.getItem(RATER_KEY)
    if (!g) {
      g = 'g' + Math.random().toString(36).slice(2, 10)
      localStorage.setItem(RATER_KEY, g)
    }
    return 'rv-' + g
  } catch {
    return ''
  }
}

function Stars({ value = 0, size = 16, onChange, className = '' }) {
  const n = Math.round(Number(value) || 0)
  return (
    <div className={['flex items-center gap-0.5', className].join(' ')} dir="ltr">
      {[1, 2, 3, 4, 5].map((i) => {
        const on = i <= n
        const Tag = onChange ? 'button' : 'span'
        return (
          <Tag
            key={i}
            onClick={onChange ? () => onChange(i) : undefined}
            aria-label={onChange ? `تقييم ${i} من ٥` : undefined}
            className={onChange ? 'min-w-[40px] min-h-[40px] grid place-items-center' : ''}
          >
            <Star
              size={size}
              strokeWidth={1.6}
              className={on ? 'text-primary' : 'text-white/20'}
              fill={on ? 'currentColor' : 'none'}
            />
          </Tag>
        )
      })}
    </div>
  )
}

export default function RateExpert() {
  const { user } = useSession()
  const { data, refetch } = useLiveShared(REVIEWS, { order: '-at' })
  const rows = useMemo(() => data || [], [data])

  const key = useMemo(() => raterKey(user), [user?.id])
  const mine = useMemo(() => rows.find((r) => r.id === key), [rows, key])

  const avg = rows.length
    ? rows.reduce((s, r) => s + (Number(r.stars) || 0), 0) / rows.length
    : 0

  const [open, setOpen] = useState(false)
  const [stars, setStars] = useState(5)
  const [note, setNote] = useState('')
  const [busy, setBusy] = useState(false)
  const [done, setDone] = useState(false)
  const [error, setError] = useState('')

  function openModal() {
    setStars(Number(mine?.stars) || 5)
    setNote(mine?.note || '')
    setDone(false)
    setError('')
    setOpen(true)
  }

  async function submit() {
    if (!key) {
      setError('تعذّر حفظ التقييم على هذا الجهاز.')
      return
    }
    setBusy(true)
    setError('')
    try {
      await db.insertShared(
        REVIEWS,
        {
          stars,
          note: note.trim().slice(0, 400),
          expert: EXPERT_NAME,
          name: user?.displayName || '',
          at: new Date().toISOString(),
        },
        key,
        { groupId: GROUP, visibleTo: 'public', writableBy: 'anyone' },
      )
      setDone(true)
      try {
        await refetch()
      } catch {}
    } catch (e) {
      setError(e?.say || 'تعذّر إرسال التقييم. حاول مرة أخرى.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <>
      <section className="card p-4 md:p-5 fade-up">
        <div className="flex items-center gap-2 text-[11px] text-primary/85">
          <Heart size={12} /> تقييمات
        </div>
        <p className="font-display text-lg text-white/95 mt-1.5">
          قيّم المفسر {EXPERT_NAME}
        </p>

        <div className="flex items-center gap-2 mt-2">
          <Stars value={avg} size={15} />
          <span className="text-[12px] text-white/55 tabular-nums">
            {rows.length ? `${avg.toFixed(1)} من ٥` : 'لا تقييمات بعد'}
          </span>
          {rows.length > 0 && (
            <span className="text-[11px] text-white/30">({rows.length} تقييم)</span>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 mt-3.5">
          <button
            onClick={openModal}
            className="btn-gold rounded-2xl min-h-[50px] flex items-center justify-center gap-2 font-bold text-[13.5px]"
          >
            <Star size={16} />
            {mine ? 'تعديل تقييمي' : 'تقييم المفسر (٥ نجوم)'}
          </button>
          <a
            href={playStoreUrl()}
            target="_blank"
            rel="noopener noreferrer"
            className="card-soft rounded-2xl min-h-[50px] flex items-center justify-center gap-2 text-[13px] text-white/75 hover:bg-white/[0.07] transition-colors"
          >
            <ExternalLink size={15} className="text-primary/80" />
            تقييم التطبيق على Google Play
          </a>
        </div>

        <p className="mt-2.5 text-[11px] text-white/30 leading-relaxed">
          تقييم المفسر يُحفظ داخل التطبيق ويظهر متوسطه للجميع. تقييم التطبيق يفتح صفحته على
          Google Play.
        </p>
      </section>

      {open &&
        createPortal(
          <div
            className="fixed inset-0 z-40 bg-black/65 backdrop-blur-sm flex items-end md:items-center justify-center"
            style={{ height: 'var(--visual-height, 100dvh)' }}
          >
            <div
              className="w-full max-w-md bg-[#0e1428] border border-primary/20 rounded-t-3xl md:rounded-3xl p-5 overflow-y-auto pb-[calc(env(safe-area-inset-bottom,0px)+1.25rem)]"
              style={{ maxHeight: 'calc(var(--visual-height, 100dvh) - 1.5rem)' }}
            >
              <div className="flex items-start justify-between gap-3">
                <h3 className="font-display text-lg text-white/95">تقييم المفسر {EXPERT_NAME}</h3>
                <button
                  onClick={() => setOpen(false)}
                  className="w-9 h-9 rounded-full bg-white/5 grid place-items-center text-white/60"
                  aria-label="إغلاق"
                >
                  <X size={16} />
                </button>
              </div>

              {done ? (
                <div className="text-center py-6">
                  <div className="w-14 h-14 mx-auto rounded-full bg-emerald-400/10 border border-emerald-300/25 grid place-items-center">
                    <Check size={24} className="text-emerald-200" />
                  </div>
                  <p className="text-white/85 text-[14px] mt-3">
                    شكراً لك — وصل تقييمك ({stars} من ٥).
                  </p>
                  <button
                    onClick={() => setOpen(false)}
                    className="btn-gold w-full mt-4 rounded-2xl min-h-[48px] font-bold text-[13.5px]"
                  >
                    تم
                  </button>
                </div>
              ) : (
                <>
                  <p className="text-[12.5px] text-white/55 mt-2 leading-relaxed">
                    اختر عدد النجوم ثم أضف ملاحظة إن أردت.
                  </p>
                  <div className="mt-3 grid place-items-center">
                    <Stars value={stars} size={34} onChange={setStars} />
                    <p className="text-[12.5px] text-primary mt-1 tabular-nums">
                      {stars} من ٥
                    </p>
                  </div>
                  <textarea
                    value={note}
                    onChange={(e) => setNote(e.target.value)}
                    rows={4}
                    placeholder="ملاحظة قصيرة (اختياري)…"
                    className="w-full mt-3 resize-none bg-white/[0.04] border border-white/10 rounded-2xl p-3.5 text-[14px] leading-relaxed text-white/90 outline-none focus:border-primary/50"
                  />
                  {error && (
                    <p className="mt-2 text-[12px] text-red-300 bg-red-500/10 border border-red-400/25 rounded-xl px-3 py-2">
                      {error}
                    </p>
                  )}
                  <button
                    onClick={submit}
                    disabled={busy}
                    className="btn-gold w-full mt-3 rounded-2xl min-h-[50px] font-bold flex items-center justify-center gap-2 disabled:opacity-60"
                  >
                    {busy ? <Loader2 size={17} className="animate-spin" /> : <Star size={17} />}
                    إرسال التقييم
                  </button>
                </>
              )}
            </div>
          </div>,
          document.getElementById('app-shell') || document.body,
        )}
    </>
  )
}

export { Stars }
