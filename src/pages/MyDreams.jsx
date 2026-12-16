import { useEffect, useMemo, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Moon, Clock3, Sparkles, ChevronLeft, BellRing, Plus, Radio } from 'lucide-react'
import { useLive, useLiveShared } from '../lib/useLive'
import { push } from '../lib/push'
import { useSession } from '../hooks/useSession'
import SignInCard from '../components/SignInCard'
import {
  DREAMS,
  APPOINTMENTS,
  APPT_STATUS,
  APPT_TYPE,
  STATUS_LABEL,
  formatPrice,
} from '../constants'

function StatusPill({ status }) {
  const done = status === 'interpreted' || status === 'done'
  return (
    <span
      className={[
        'inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-medium border',
        done
          ? 'bg-emerald-400/10 border-emerald-300/25 text-emerald-200/90'
          : 'bg-amber-400/10 border-amber-300/25 text-amber-200/90',
      ].join(' ')}
    >
      {done ? <Sparkles size={11} /> : <Clock3 size={11} />}
      {STATUS_LABEL[status] || status}
    </span>
  )
}

function elapsedLabel(iso) {
  if (!iso) return ''
  const ms = Date.now() - new Date(iso).getTime()
  if (!Number.isFinite(ms) || ms < 0) return ''
  const h = Math.floor(ms / 3600000)
  if (h < 1) return 'قبل قليل'
  if (h < 24) return `مضى ${h} ساعة`
  const d = Math.floor(h / 24)
  return `مضى ${d} يوم`
}

function SkeletonCard() {
  return (
    <div className="card p-4 animate-pulse">
      <div className="h-3 w-24 bg-white/10 rounded-full" />
      <div className="h-3 w-full bg-white/[0.07] rounded-full mt-3" />
      <div className="h-3 w-2/3 bg-white/[0.07] rounded-full mt-2" />
    </div>
  )
}

export default function MyDreams() {
  const navigate = useNavigate()
  const { user } = useSession()
  // AI dreams live in the private pool, paid expert requests in the shared one
  const { data: mine, loading: loadingMine } = useLive(DREAMS)
  const { data: shared, loading: loadingShared } = useLiveShared(DREAMS)
  const { data: appts } = useLiveShared(APPOINTMENTS, { order: '-waitingSince' })
  const loading = loadingMine || loadingShared
  const [pushState, setPushState] = useState(null)

  useEffect(() => {
    setPushState(push.diagnose())
  }, [])

  const dreams = useMemo(() => {
    const all = [...(mine || []), ...(shared || [])]
    return all.sort((a, b) =>
      String(b.createdAt || b.submittedAt || '').localeCompare(
        String(a.createdAt || a.submittedAt || ''),
      ),
    )
  }, [mine, shared])
  const awaiting = dreams.filter((d) => d.status === 'awaiting').length
  const liveAppts = (appts || []).filter(
    (a) => a.status === 'waiting' || a.status === 'in_progress',
  )

  async function enableNotifications() {
    try {
      const perm = await push.requestPermission()
      if (perm === 'granted') {
        await push.subscribe()
        setPushState(push.diagnose())
      }
    } catch {}
  }

  return (
    <div className="space-y-5">
      <header className="fade-up flex items-start justify-between gap-3">
        <div>
          <h2 className="font-display text-2xl md:text-3xl text-white/95">سجل أحلامي</h2>
          <p className="text-white/45 text-[13px] mt-1">
            {dreams.length === 0
              ? 'كل حلم تكتبه يُحفظ هنا مع تفسيره.'
              : `${dreams.length} حلماً محفوظاً${awaiting ? ` — ${awaiting} قيد المراجعة` : ''}`}
          </p>
        </div>
        <Link
          to="/"
          className="btn-gold rounded-full px-4 min-h-[44px] flex items-center gap-1.5 text-[13px] font-bold shrink-0"
        >
          <Plus size={16} /> حلم جديد
        </Link>
      </header>

      {!user && (
        <SignInCard
          compact
          title="سجلك مربوط بحسابك"
          note="سجّل الدخول لتجد أحلامك على أي جهاز."
          className="fade-up"
        />
      )}

      {pushState && pushState.canSchedule === false && pushState.reason === 'needs_permission' && (
        <button
          onClick={enableNotifications}
          className="w-full card-soft px-4 py-3 flex items-center gap-3 text-right hover:bg-white/[0.06] transition-colors"
        >
          <span className="w-9 h-9 rounded-full bg-primary/15 grid place-items-center shrink-0">
            <BellRing size={16} className="text-primary" />
          </span>
          <span className="flex-1 min-w-0">
            <span className="block text-[13px] text-white/85">فعّل الإشعارات</span>
            <span className="block text-[11px] text-white/40">
              ليصلك تنبيه فوري عندما يجهز تفسير المفسر.
            </span>
          </span>
        </button>
      )}

      {liveAppts.length > 0 && (
        <section className="card p-4 space-y-2 fade-up">
          <div className="flex items-center gap-2 text-[11px] text-[#c4b5fd]">
            <Radio size={13} /> مواعيدي المباشرة
          </div>
          {liveAppts.map((a) => (
            <Link
              key={a.id}
              to={'/live-chat/' + a.id}
              className="flex items-center justify-between gap-3 rounded-xl border border-white/10 bg-white/[0.03] px-3 py-2.5 hover:bg-white/[0.07] transition-colors"
            >
              <div className="min-w-0">
                <p className="text-[12.5px] text-white/85">
                  موعد #{a.number} — {APPT_TYPE[a.type]}
                </p>
                <p className="text-[11px] text-white/40 mt-0.5">
                  {formatPrice(a.price, a.currency)} · {APPT_STATUS[a.status]}
                </p>
              </div>
              <ChevronLeft size={15} className="text-white/30 shrink-0" />
            </Link>
          ))}
          <p className="text-[10.5px] text-white/30 leading-relaxed">
            اضغط للدخول إلى غرفة الموعد ومتابعة المحادثة مع المفسر.
          </p>
        </section>
      )}

      {loading ? (
        <div className="space-y-3">
          <SkeletonCard />
          <SkeletonCard />
        </div>
      ) : dreams.length === 0 ? (
        <div className="card p-10 text-center fade-up">
          <div className="w-16 h-16 mx-auto rounded-full bg-primary/10 border border-primary/25 grid place-items-center">
            <Moon size={26} className="text-primary" />
          </div>
          <h3 className="font-display text-xl text-white/90 mt-4">لا أحلام بعد</h3>
          <p className="text-white/40 text-[13px] mt-2 leading-relaxed max-w-xs mx-auto">
            اكتب أول حلم رأيته، وستجد تفسيره هنا مع كل ما يأتي بعده.
          </p>
          <button
            onClick={() => navigate('/')}
            className="btn-gold mt-5 rounded-full px-6 min-h-[46px] font-bold text-[13px]"
          >
            اكتب حلمك الأول
          </button>
        </div>
      ) : (
        <div className="space-y-3">
          {dreams.map((d, i) => (
            <Link
              key={d.id}
              to={'/dream/' + d.id}
              className="card block p-4 hover:border-primary/35 transition-colors fade-up"
              style={{ animationDelay: `${Math.min(i, 6) * 45}ms` }}
            >
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-2">
                  <StatusPill status={d.status} />
                  <span className="text-[11px] text-white/30">
                    {d.kind === 'expert' ? 'مفسر خبير' : 'ذكاء اصطناعي'}
                  </span>
                </div>
                <ChevronLeft size={16} className="text-white/30 shrink-0 mt-1" />
              </div>
              <p className="text-white/80 text-[14px] leading-relaxed mt-2.5 line-clamp-2">
                {d.text}
              </p>
              {d.status === 'awaiting' ? (
                <p className="text-[11px] text-amber-200/60 mt-2">
                  قيد المراجعة {elapsedLabel(d.submittedAt || d.createdAt) || 'الآن'} — الرد
                  المتوقع خلال ٢٤ ساعة، ويصلك إشعار فور جهوزه.
                </p>
              ) : (
                <p className="text-[11px] text-white/35 mt-2 line-clamp-1">
                  {d.interpretation}
                </p>
              )}
            </Link>
          ))}
        </div>
      )}
    </div>
  )
}
