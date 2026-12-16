import { useMemo } from 'react'
import { useLiveShared } from '../lib/useLive'
import { SETTINGS, PRICING_ID, DEFAULT_PRICING, DEFAULT_BANK } from '../constants'

const num = (v, fallback) => {
  const n = Number(v)
  return Number.isFinite(n) && n >= 0 ? n : fallback
}

const bool = (v, fallback) => (typeof v === 'boolean' ? v : fallback)

const str = (v, fallback = '') =>
  typeof v === 'string' && v.trim() ? v.trim() : fallback

/**
 * أسعار الخدمات التي يحددها صاحب التطبيق في لوحة التحكم
 * (تُقرأ من قاعدة البيانات، وتتحدّث مباشرة لكل المستخدمين).
 */
export function usePricing() {
  const { data, loading } = useLiveShared(SETTINGS)

  const pricing = useMemo(() => {
    const row = (data || []).find((r) => r && r.id === PRICING_ID) || {}
    return {
      callPrice: num(row.callPrice, DEFAULT_PRICING.callPrice),
      messagePrice: num(row.messagePrice, DEFAULT_PRICING.messagePrice),
      currency:
        typeof row.currency === 'string' && row.currency.trim()
          ? row.currency.trim()
          : DEFAULT_PRICING.currency,
      callEnabled: bool(row.callEnabled, DEFAULT_PRICING.callEnabled),
      messageEnabled: bool(row.messageEnabled, DEFAULT_PRICING.messageEnabled),
      ibanTL: str(row.ibanTL, DEFAULT_BANK.ibanTL),
      ibanUSD: str(row.ibanUSD, DEFAULT_BANK.ibanUSD),
      swift: str(row.swift, DEFAULT_BANK.swift),
      updatedAt: row.updatedAt || '',
    }
  }, [data])

  return { pricing, loading }
}
