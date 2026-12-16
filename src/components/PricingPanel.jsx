import { useEffect, useState } from 'react'
import { Coins, Phone, MessageSquare, Loader2, Save, Info, Check, Landmark } from 'lucide-react'
import { db } from '../lib/db'
import { usePricing } from '../hooks/usePricing'
import {
  SETTINGS,
  PRICING_ID,
  GROUP,
  DEFAULT_PRICING,
  DEFAULT_BANK,
  BANK_TRANSFER_VISIBLE,
  formatPrice,
} from '../constants'

function ServiceRow({ icon: Icon, title, subtitle, enabled, onToggle, price, onPrice, currency }) {
  return (
    <div
      className={[
        'rounded-2xl border p-3.5 transition-colors',
        enabled ? 'bg-primary/[0.06] border-primary/30' : 'bg-white/[0.03] border-white/10',
      ].join(' ')}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-start gap-2.5 min-w-0">
          <span
            className={[
              'w-9 h-9 shrink-0 rounded-full grid place-items-center',
              enabled ? 'bg-primary/15 text-primary' : 'bg-white/5 text-white/40',
            ].join(' ')}
          >
            <Icon size={15} />
          </span>
          <div className="min-w-0">
            <p className="text-white/90 text-[13.5px] font-semibold">{title}</p>
            <p className="text-[11px] text-white/40 mt-0.5 leading-relaxed">{subtitle}</p>
          </div>
        </div>
        <button
          onClick={onToggle}
          className="shrink-0 min-h-[36px] px-3 rounded-full text-[11px] border transition-colors"
          style={{ borderColor: 'rgba(255,255,255,0.12)' }}
        >
          <span className={enabled ? 'text-primary' : 'text-white/40'}>
            {enabled ? 'مُفعّلة' : 'موقوفة'}
          </span>
        </button>
      </div>

      <div className="flex items-center gap-2 mt-3">
        <label className="text-[11px] text-white/40 shrink-0">السعر</label>
        <input
          value={price}
          onChange={(e) => onPrice(e.target.value)}
          inputMode="decimal"
          dir="ltr"
          className="flex-1 min-w-0 bg-white/[0.05] border border-white/10 rounded-xl px-3 min-h-[42px] text-[14px] text-white/90 tabular-nums outline-none focus:border-primary/50"
        />
        <span className="text-[12px] text-primary/80 shrink-0 tabular-nums w-10 text-center">
          {currency || '$'}
        </span>
      </div>
    </div>
  )
}

export default function PricingPanel({ onToast }) {
  const { pricing } = usePricing()
  const [callPrice, setCallPrice] = useState(String(DEFAULT_PRICING.callPrice))
  const [messagePrice, setMessagePrice] = useState(String(DEFAULT_PRICING.messagePrice))
  const [currency, setCurrency] = useState(DEFAULT_PRICING.currency)
  const [callEnabled, setCallEnabled] = useState(DEFAULT_PRICING.callEnabled)
  const [messageEnabled, setMessageEnabled] = useState(DEFAULT_PRICING.messageEnabled)
  const [ibanTL, setIbanTL] = useState(DEFAULT_BANK.ibanTL)
  const [ibanUSD, setIbanUSD] = useState(DEFAULT_BANK.ibanUSD)
  const [swift, setSwift] = useState(DEFAULT_BANK.swift)
  const [busy, setBusy] = useState(false)
  const [saved, setSaved] = useState(false)
  const [error, setError] = useState('')

  // املأ الحقول من القيم المحفوظة عند وصولها
  useEffect(() => {
    setCallPrice(String(pricing.callPrice))
    setMessagePrice(String(pricing.messagePrice))
    setCurrency(pricing.currency)
    setCallEnabled(pricing.callEnabled)
    setMessageEnabled(pricing.messageEnabled)
    setIbanTL(pricing.ibanTL || '')
    setIbanUSD(pricing.ibanUSD || '')
    setSwift(pricing.swift || '')
  }, [
    pricing.callPrice,
    pricing.messagePrice,
    pricing.currency,
    pricing.callEnabled,
    pricing.messageEnabled,
    pricing.ibanTL,
    pricing.ibanUSD,
    pricing.swift,
  ])

  async function save() {
    const call = Number(String(callPrice).replace(',', '.'))
    const msg = Number(String(messagePrice).replace(',', '.'))
    if (!Number.isFinite(call) || call < 0 || !Number.isFinite(msg) || msg < 0) {
      setError('اكتب سعراً صحيحاً (رقم صفر أو أكثر).')
      return
    }
    setBusy(true)
    setError('')
    try {
      await db.upsertShared(
        SETTINGS,
        {
          callPrice: call,
          messagePrice: msg,
          currency: currency.trim() || '$',
          callEnabled,
          messageEnabled,
          ibanTL: ibanTL.trim(),
          ibanUSD: ibanUSD.trim(),
          swift: swift.trim().toUpperCase(),
          updatedAt: new Date().toISOString(),
        },
        PRICING_ID,
        { groupId: GROUP, visibleTo: 'public' },
      )
      setSaved(true)
      setTimeout(() => setSaved(false), 2600)
      if (onToast) onToast('حُفظت الأسعار وظهرت لكل المستخدمين.')
    } catch (e) {
      setError(e?.say || 'تعذّر حفظ الأسعار. حاول مرة أخرى.')
    } finally {
      setBusy(false)
    }
  }

  const callNum = Number(String(callPrice).replace(',', '.'))
  const msgNum = Number(String(messagePrice).replace(',', '.'))

  return (
    <div className="space-y-4">
      <section className="card p-4 md:p-5">
        <h3 className="font-display text-lg text-white/95 flex items-center gap-2">
          <Coins size={16} className="text-primary" /> إعدادات التسعير
        </h3>
        <p className="text-[11.5px] text-white/40 mt-1.5 leading-relaxed">
          أنت من يحدد سعر المكالمة وسعر الرسالة. التغيير يُحفظ في قاعدة البيانات ويظهر فوراً في
          صفحة الدفع لدى كل المستخدمين — ويمكنك إيقاف أي خدمة دون حذفها.
        </p>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3 mt-4">
          <ServiceRow
            icon={Phone}
            title="مكالمة مباشرة مع المفسر"
            subtitle="مكالمة صوتية لتفسير الحلم بالتفصيل"
            enabled={callEnabled}
            onToggle={() => setCallEnabled(!callEnabled)}
            price={callPrice}
            onPrice={setCallPrice}
            currency={currency}
          />
          <ServiceRow
            icon={MessageSquare}
            title="رسالة تفسير مكتوبة"
            subtitle="تفسير مفصّل يكتبه المفسر لك كتابةً"
            enabled={messageEnabled}
            onToggle={() => setMessageEnabled(!messageEnabled)}
            price={messagePrice}
            onPrice={setMessagePrice}
            currency={currency}
          />
        </div>

        <div className="mt-4">
          <label className="block text-[11.5px] text-white/50 mb-1.5">العملة</label>
          <div className="flex gap-2">
            {['$', 'TL', '€'].map((c) => (
              <button
                key={c}
                onClick={() => setCurrency(c)}
                className={[
                  'min-h-[42px] px-4 rounded-xl border text-[13px] transition-colors',
                  currency === c
                    ? 'bg-primary text-[#0b1024] border-primary font-bold'
                    : 'bg-white/[0.04] border-white/10 text-white/60',
                ].join(' ')}
              >
                {c}
              </button>
            ))}
            <input
              value={currency}
              onChange={(e) => setCurrency(e.target.value.slice(0, 6))}
              dir="ltr"
              aria-label="عملة أخرى"
              className="flex-1 min-w-0 bg-white/[0.04] border border-white/10 rounded-xl px-3 min-h-[42px] text-[13px] text-white/80 outline-none focus:border-primary/50"
            />
          </div>
        </div>

        {/* معاينة */}
        <div className="mt-4 rounded-2xl bg-[#0b1024]/70 border border-primary/20 p-3.5">
          <p className="text-[10.5px] text-white/35 mb-2">كما يراها المستخدم في صفحة الدفع</p>
          <div className="space-y-1.5">
            {callEnabled ? (
              <p className="text-[12.5px] text-white/75 flex items-center justify-between gap-2">
                <span className="flex items-center gap-2">
                  <Phone size={12} className="text-primary/70" /> مكالمة مباشرة
                </span>
                <span className="text-primary tabular-nums">
                  {formatPrice(Number.isFinite(callNum) ? callNum : 0, currency)}
                </span>
              </p>
            ) : (
              <p className="text-[11.5px] text-white/30">المكالمة موقوفة — لا تظهر للمستخدم.</p>
            )}
            {messageEnabled ? (
              <p className="text-[12.5px] text-white/75 flex items-center justify-between gap-2">
                <span className="flex items-center gap-2">
                  <MessageSquare size={12} className="text-primary/70" /> رسالة تفسير
                </span>
                <span className="text-primary tabular-nums">
                  {formatPrice(Number.isFinite(msgNum) ? msgNum : 0, currency)}
                </span>
              </p>
            ) : (
              <p className="text-[11.5px] text-white/30">الرسالة موقوفة — لا تظهر للمستخدم.</p>
            )}
          </div>
        </div>

        {/* حسابات التحويل — أرقام الحساب تُحفظ هنا فقط، ولا تُكتب في الكود */}
        <div className={BANK_TRANSFER_VISIBLE ? 'mt-5 pt-4 border-t border-white/10' : 'hidden'} aria-hidden={!BANK_TRANSFER_VISIBLE}>
          <p className="text-[12.5px] text-white/85 font-semibold flex items-center gap-2">
            <Landmark size={14} className="text-primary" /> حسابات التحويل البنكي
          </p>
          <p className="text-[11px] text-white/40 mt-1 leading-relaxed">
            أدخل رقم الحساب مرة واحدة هنا — يُحفظ في قاعدة البيانات ويظهر لدفع الزوار في صفحة
            الدفع، ولا يُكتب في كود التطبيق. اتركه فارغاً لإخفاء بطاقة الحساب.
          </p>

          <div className="mt-3 space-y-2.5">
            {[
              { label: 'IBAN TL — داخل تركيا', value: ibanTL, set: setIbanTL, ph: 'TR00 0000 …' },
              { label: 'IBAN USD — خارج تركيا', value: ibanUSD, set: setIbanUSD, ph: 'TR00 0000 …' },
              { label: 'SWIFT / BIC', value: swift, set: setSwift, ph: 'XXXXXXXX' },
            ].map((f) => (
              <div key={f.label}>
                <label className="block text-[11px] text-white/45 mb-1">{f.label}</label>
                <input
                  value={f.value}
                  onChange={(e) => f.set(e.target.value)}
                  placeholder={f.ph}
                  dir="ltr"
                  autoCapitalize="characters"
                  className="w-full bg-white/[0.05] border border-white/10 rounded-xl px-3 min-h-[44px] text-[13.5px] text-white/90 tabular-nums tracking-wide outline-none focus:border-primary/50"
                />
              </div>
            ))}
          </div>
        </div>

        {error && (
          <p className="mt-3 text-[12px] text-red-300 bg-red-500/10 border border-red-400/25 rounded-xl px-3 py-2">
            {error}
          </p>
        )}

        <button
          onClick={save}
          disabled={busy}
          className="btn-gold w-full mt-4 rounded-2xl min-h-[50px] flex items-center justify-center gap-2 font-bold text-[14px] disabled:opacity-60"
        >
          {busy ? (
            <Loader2 size={17} className="animate-spin" />
          ) : saved ? (
            <Check size={17} />
          ) : (
            <Save size={17} />
          )}
          {busy ? 'جارٍ الحفظ…' : saved ? 'تم الحفظ' : 'حفظ الأسعار'}
        </button>
      </section>

      <section className="card-soft p-4 flex items-start gap-3">
        <span className="w-9 h-9 shrink-0 rounded-full bg-white/5 grid place-items-center">
          <Info size={15} className="text-primary/80" />
        </span>
        <p className="text-[11.5px] text-white/40 leading-relaxed">
          الأسعار تحددها أنت للمكالمة والرسالة، والدفع يتم عبر Google Play داخل تطبيق المتجر —
          والتطبيق لا يحتفظ بأي مبلغ. باقات التفسير البشري تبقى كما هي في صفحة الدفع.
        </p>
      </section>
    </div>
  )
}
