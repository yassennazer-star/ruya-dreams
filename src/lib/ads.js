/**
 * Ads — AdMob rewarded only, hardcoded IDs (Whacka platform is gone).
 * Works only inside the Capacitor Android build with the AdMob plugin.
 * On web every call returns false / null and the app continues.
 */

const APP_ID = 'ca-app-pub-1283478463633147~6568832526'
const REWARDED_ID = 'ca-app-pub-1283478463633147/9490509336'

let _ready = null

function plugin() {
  try {
    const cap = window.Capacitor
    if (!cap?.isNativePlatform?.()) return null
    if (typeof cap.isPluginAvailable === 'function' && !cap.isPluginAvailable('AdMob')) return null
    return cap.Plugins?.AdMob || null
  } catch {
    return null
  }
}

async function ensureReady(ad) {
  if (!_ready) {
    _ready = (async () => {
      try {
        const info = await ad.requestConsentInfo()
        if (info && info.isConsentFormAvailable && info.status === 'REQUIRED') await ad.showConsentForm()
      } catch (err) {
        console.warn('[ads] consent step skipped:', err && err.message ? err.message : err)
      }
      await ad.initialize({})
      return true
    })().catch((err) => {
      _ready = null
      throw err
    })
  }
  return _ready
}

function once(ad, eventName, timeoutMs) {
  return new Promise((resolve) => {
    let handle = null
    let done = false
    const finish = (v) => {
      if (done) return
      done = true
      clearTimeout(timer)
      try { handle && handle.remove && handle.remove() } catch { /* ignore */ }
      resolve(v)
    }
    const timer = setTimeout(() => finish(undefined), timeoutMs)
    Promise.resolve(ad.addListener(eventName, (payload) => finish(payload === undefined ? null : payload)))
      .then((h) => { handle = h; if (done) { try { h && h.remove && h.remove() } catch { /* ignore */ } } })
      .catch(() => finish(undefined))
  })
}

export const ads = {
  async status() {
    const ad = plugin()
    return {
      native: !!ad,
      platform: ad ? 'android' : null,
      available: !!ad,
      placements: ad ? ['dream-interpretation'] : [],
      reason: ad ? null : 'web',
      appId: APP_ID,
    }
  },

  async ready() {
    const ad = plugin()
    if (!ad) return false
    try {
      await ensureReady(ad)
      return true
    } catch {
      return false
    }
  },

  // No banner / interstitial in this app anymore.
  async banner() { return false },
  async hideBanner() { return false },
  async resumeBanner() { return false },
  async removeBanner() { return false },
  async interstitial() { return false },

  /**
   * Rewarded video. Resolves { type, amount } only if watched to the end.
   */
  async rewarded() {
    const ad = plugin()
    if (!ad) return null
    try {
      await ensureReady(ad)
      await ad.prepareRewardVideoAd({ adId: REWARDED_ID, isTesting: false })
      const rewardEvent = once(ad, 'onRewardedVideoAdReward', 180_000)
      const dismissed = once(ad, 'onRewardedVideoAdDismissed', 180_000)
      const shown = await ad.showRewardVideoAd()
      const fromEvent = await Promise.race([rewardEvent, dismissed.then(() => undefined)])
      const reward = (shown && typeof shown === 'object' && 'type' in shown) ? shown : fromEvent
      await dismissed
      if (reward && typeof reward === 'object') return { type: String(reward.type || 'reward'), amount: Number(reward.amount) || 1 }
      return null
    } catch (err) {
      console.warn('[ads] rewarded failed:', err && err.message ? err.message : err)
      return null
    }
  },
}
