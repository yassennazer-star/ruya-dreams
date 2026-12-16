import { useEffect, useState } from 'react'
import { Coins, Copy, Check, Info, Smartphone, MonitorX, Loader2 } from 'lucide-react'
import { ads } from '../lib/ads'
import {
  ADMOB_IDS,
  AD_BANNER_PLACEMENT,
  AD_REWARDED_PLACEMENT,
} from '../constants'

const PLACEMENTS = [
  {
    key: AD_REWARDED_PLACEMENT,
    title: 'إعلان مكافأة (Rewarded)',
    where: 'بوابة التفسير: لا يُفسّر أي حلم قبل مشاهدة هذا الإعلان كاملاً، وكل تفسير يحتاج مشاهدة واحدة.',
  },
  {
    key: AD_BANNER_PLACEMENT,
    title: 'بانر (Banner)',
    where: 'أسفل صفحة التفسير.',
  },
]

function CopyRow({ label, value }) {
  const [ok, setOk] = useState(false)
  async function copy() {
    try {
      await navigator.clipboard.writeText(value)
      setOk(true)
      setTimeout(() => setOk(false), 1600)
    } catch {
      setOk(false)
    }
  }
  return (
    <div className="rounded-xl bg-white/[0.03] border border-white/10 px-3 py-2.5">
      <div className="flex items-center justify-between gap-2">
        <span className="text-[11px] text-white/40">{label}</span>
        <button
          onClick={copy}
          className="inline-flex items-center gap-1 text-[11px] text-primary/80 hover:text-primary min-h-[28px]"
        >
          {ok ? <Check size={12} /> : <Copy size={12} />}
          {ok ? 'نُسخ' : 'نسخ'}
        </button>
      </div>
      <p className="text-[11.5px] text-white/75 mt-1 break-all tabular-nums" dir="ltr">
        {value}
      </p>
    </div>
  )
}

export default function AdsPanel() {
  const [status, setStatus] = useState(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    let alive = true
    ads
      .status()
      .then((s) => {
        if (alive) setStatus(s)
      })
      .catch(() => {})
      .finally(() => {
        if (alive) setLoading(false)
      })
    return () => {
      alive = false
    }
  }, [])

  const available = !!status?.available

  return (
    <div className="space-y-4">
      <section className="card p-4 md:p-5">
        <div className="flex items-center gap-2 text-primary/85 text-[12px]">
          <Coins size={13} /> حالة الإعلانات
        </div>

        {loading ? (
          <div className="flex justify-center py-6 text-primary/60">
            <Loader2 className="animate-spin" size={18} />
          </div>
        ) : (
          <div
            className={[
              'mt-3 rounded-2xl px-4 py-3 border text-[12.5px] leading-relaxed flex items-start gap-2',
              available
                ? 'bg-emerald-400/10 border-emerald-300/25 text-emerald-200/90'
                : 'bg-amber-300/10 border-amber-300/30 text-amber-100',
            ].join(' ')}
          >
            {available ? <Smartphone size={15} className="mt-0.5 shrink-0" /> : <MonitorX size={15} className="mt-0.5 shrink-0" />}
            <span>
              {available
                ? 'أنت داخل نسخة المتجر والإعلانات مُهيّأة — الإعلانات تعمل فعلياً.'
                : 'أنت الآن على نسخة الويب: لا إعلانات هنا إطلاقاً. الإعلانات تظهر فقط في نسخة Google Play / App Store بعد إدخال معرّفات AdMob وبناء نسخة المتجر.'}
            </span>
          </div>
        )}

        <div className="mt-3 grid grid-cols-1 md:grid-cols-2 gap-3">
          {PLACEMENTS.map((p) => (
            <div key={p.key} className="rounded-2xl border border-white/10 bg-white/[0.025] p-3">
              <p className="text-[12.5px] text-white/85 font-bold">{p.title}</p>
              <p className="text-[11px] text-white/40 mt-1 leading-relaxed">{p.where}</p>
              <p className="text-[10.5px] text-white/30 mt-1.5 tabular-nums" dir="ltr">
                {p.key}
              </p>
            </div>
          ))}
        </div>
      </section>

      <section className="card p-4 md:p-5">
        <p className="text-[12px] text-primary/85 font-bold">المعرّفات المستخدمة الآن</p>
        <p className="text-[11px] text-white/40 mt-1 leading-relaxed">
          {ADMOB_IDS.isTest
            ? 'هذه معرّفات جوجل التجريبية — تصلح للتجربة فقط ولا تُدرّ أرباحاً.'
            : 'هذه معرّفاتك الحقيقية.'}
        </p>

        <div className="mt-3 space-y-2">
          <CopyRow label="AdMob App ID" value={ADMOB_IDS.appId} />
          <CopyRow label="Rewarded Unit ID" value={ADMOB_IDS.rewardedId} />
        </div>

        <div className="mt-3 rounded-2xl bg-white/[0.03] border border-white/10 p-3 flex items-start gap-2">
          <Info size={13} className="text-primary/70 mt-0.5 shrink-0" />
          <p className="text-[11.5px] text-white/45 leading-relaxed">
            لتغييرها إلى معرّفاتك: افتح بطاقة «إضافة إعلانات AdMob» في المحادثة وألصق معرّفاتك مرة
            واحدة (لا تُحفظ في الكود)، ثم أعد بناء نسخة المتجر من App tab → App stores. المعرّفات
            الحقيقية لا تُكتب في كود التطبيق لأنه مقروء لأي أحد، ولأن المعرّفات التجريبية لا تُربح
            شيئاً.
          </p>
        </div>
      </section>

      <p className="text-[11px] leading-relaxed text-white/30">
        ملاحظة صريحة: الأرباح تصلك من حسابك في AdMob مباشرة، والتطبيق لا يحتفظ بأي مبلغ.
      </p>
    </div>
  )
}
