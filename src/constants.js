// ── اسم التطبيق الظاهر ──
// الاسم الكامل يظهر في الواجهة (الشعار/الترويسة)، والاسم القصير في المواضع الضيقة.
export const APP_NAME = 'تفسير الاحلام - رؤيا'
export const APP_SHORT_NAME = 'رؤيا'

export const DREAMS = 'dreams'
export const APPOINTMENTS = 'appointments'
export const EARNINGS = 'earnings'
export const AD_VIEWS = 'ad_views'
export const POSTS = 'blog_posts'
export const SETTINGS = 'app_settings'
export const REVIEWS = 'reviews'
export const PRICING_ID = 'pricing'

export const GROUP = 'key:interpreters'
export const HERO_IMG =
  'https://api.whacka.app/storage/v1/object/public/app-images/projects/c62e6c11-de80-43d7-b16e-9d6c48e2790c/gen-238d8b56-1794798448238.webp'

export const EXPERT_NAME = 'نذير ياسين'

// ── التقييم ──
// معرّف حزمة التطبيق على Google Play (مثال: com.ruya.dreams).
// إن كان فارغاً يفتح زر التقييم نتيجة البحث في Google Play.
export const PLAY_STORE_PACKAGE = 'com.nazeryassen.dreamai2'

export function playStoreUrl(query = 'تفسير الأحلام') {
  return PLAY_STORE_PACKAGE
    ? `https://play.google.com/store/apps/details?id=${PLAY_STORE_PACKAGE}`
    : `https://play.google.com/store/search?q=${encodeURIComponent(query)}&c=apps`
}

export const MARITAL_STATUSES = [
  'أعزب',
  'متزوج',
  'متزوجة',
  'مطلق',
  'مطلقة',
  'أرمل',
  'أرملة',
]

// ── باقات التفسير البشري ──
// قاعدة ثابتة: لكل عملة حقلها الخاص واسمها الخاص، ولا تُجمع عملتان في حقل واحد.
export const PACKAGES = [
  {
    id: 'single_dream',
    name: 'تفسير خبير مستعجل',
    description: 'رد المفسر خلال 24 ساعة',
    credits: 1,
    price_tr: 350,
    tr_currency: 'TL',
    price_usd: 15,
    usd_currency: "$",
  },
  {
    id: 'bundle_3',
    name: 'باقة 3 تفسيرات خبراء',
    description: 'لثلاثة أحلام بسعر أوفر - الأفضل',
    credits: 3,
    price_tr: 850,
    tr_currency: 'TL',
    price_usd: 35,
    usd_currency: "$",
    best: true,
  },
]

// معرّفات الباقات القديمة المحفوظة في طلبات سابقة، تُقرأ إلى الباقة الجديدة.
const LEGACY_PACKAGE_IDS = {
  'expert-single': 'single_dream',
  'expert-pack3': 'bundle_3',
}

export function findPackage(id) {
  const key = LEGACY_PACKAGE_IDS[id] || id
  return PACKAGES.find((p) => p.id === key) || null
}

// السعر التركي وحده، السطر الأول
export function formatTrPrice(pkg) {
  if (!pkg) return '—'
  return `${pkg.price_tr} ${pkg.tr_currency}`
}

// السعر الدولاري وحده، السطر الثاني
export function formatUsdPrice(pkg) {
  if (!pkg) return '—'
  return `${pkg.price_usd} ${pkg.usd_currency}`
}

// ── حسابات التحويل ──
// الدفع في التطبيق يعتمد على Google Play Billing فقط.
// هذا المفتاح يُخفي قسم التحويل البنكي بالكامل من الواجهة (حقوله وأرقامه)
// دون حذف أي بيانات محفوظة في قاعدة البيانات — أعده إلى true ليظهر مرة أخرى.
export const BANK_TRANSFER_VISIBLE = false

// إخفاء جزئي للآيبان في الواجهة: أول ٤ رموز + نجوم + آخر ٦ أرقام
// مثال: TR00 **** **** **** 1234 56
export function maskIban(iban) {
  const raw = String(iban || '').replace(/\s+/g, '')
  if (!raw) return '—'
  if (raw.length <= 10) return raw
  const masked = raw.slice(0, 4) + '*'.repeat(raw.length - 10) + raw.slice(-6)
  return masked.replace(/(.{4})/g, '$1 ').trim()
}

// أرقام الحساب البنكي لا تُكتب في الكود إطلاقاً.
// تُحفظ في إعدادات التطبيق (قاعدة البيانات) ويُدخلها صاحب التطبيق من لوحة التحكم،
// ويقرأها صفحة الدفع لكل زائر ليحوّل المبلغ.
export const BANK_TR = {
  title: 'داخل تركيا',
  flag: '🇹🇷',
  label: 'IBAN TL',
  field: 'ibanTL',
  name: 'YASSIN',
  extra: 'حوالة داخلية فقط',
}

export const BANK_INTL = {
  title: 'خارج تركيا',
  flag: '🌍',
  label: 'IBAN USD',
  field: 'ibanUSD',
  name: 'YASSIN',
  extra: 'Please select OUR for fees',
}

export const DEFAULT_BANK = {
  ibanTL: '',
  ibanUSD: '',
  swift: '',
}

// ── الإعلان الذي يفتح التفسير ──
// إعلان مكافأة (Rewarded) كامل: لا تفسير إلا بعده، وكل تفسير = مشاهدة واحدة.
export const AD_REWARDED_PLACEMENT = 'dream-interpretation'
export const AD_BANNER_PLACEMENT = 'wait-15s'
// الإعلان البيني (Interstitial) — لم يبق له دور في بوابة التفسير.
export const AD_INTERSTITIAL_PLACEMENT = 'free-result'
export const AD_WAIT_SECONDS = 15

// ── معرّفات AdMob ──
// هذه معرّفات جوجل التجريبية، تُستبدل بمعرّفاتك الحقيقية مرة واحدة عبر بطاقة
// «إضافة الإعلانات» التي تُفتح لك في المحادثة (أو من App tab → App stores).
// المعرّفات الحقيقية لا تُحفظ في الكود — الكود هنا مرجع للمعرّفات الحالية فقط.
export const ADMOB_IDS = {
  appId: 'ca-app-pub-3940256099942544~3347511713',
  interstitialId: 'ca-app-pub-3940256099942544/1033173712',
  rewardedId: 'ca-app-pub-3940256099942544/5224354917',
  isTest: true,
}

// قيمة تقديرية للمشاهدة الواحدة بالدولار (تُعدّل بحسب أرباحك الحقيقية من AdMob)
export const AD_VIEW_RATE_USD = 0.005

// ── التفسير المجاني: واحد كل ٢٤ ساعة لكل مستخدم ──
export const FREE_WINDOW_HOURS = 24
export const FREE_KEY = 'ruya_free_last'
export const DRAFT_KEY = 'ruya_dream_draft'
export const GUEST_KEY = 'ruya_guest'

// ── التسعير: أسعار يحددها صاحب التطبيق من لوحة التحكم ──
export const DEFAULT_PRICING = {
  callEnabled: true,
  callPrice: 10,
  messageEnabled: true,
  messagePrice: 9,
  currency: '$',
}

export function formatPrice(value, currency = '$') {
  const n = Number(value)
  if (!Number.isFinite(n)) return '—'
  const shown = n.toLocaleString('en-US', { maximumFractionDigits: 2 })
  if (!currency) return shown
  return currency === '$' ? `$${shown}` : `${shown} ${currency}`
}

export const STATUS_LABEL = {
  awaiting: 'قيد المراجعة',
  interpreted: 'تم التفسير',
  done: 'تم التفسير',
}

// ── غرفة الموعد المباشر ──
// حالات الموعد: waiting → in_progress → closed ، أو cancelled / refunded
// (الموعد الملغى يبقى في السجل ولا يُحذف).
export const APPT_STATUS = {
  waiting: 'بانتظار المفسر',
  in_progress: 'المفسر في الغرفة',
  closed: 'مكتمل',
  cancelled: 'ملغى',
  refunded: 'مسترجع',
}

export const APPT_TYPE = {
  call: 'مكالمة مباشرة',
  message: 'رسالة مكتوبة',
}

// مهلة الاسترجاع الكامل بعد دخول المفسر (بالدقائق).
export const REFUND_WINDOW_MINUTES = 2

/** حساب نسبة الاسترجاع بحسب حالة الموعد ووقت دخول المفسر. */
export function refundPercentFor(appt) {
  if (!appt) return 0
  if (appt.status !== 'waiting' && appt.status !== 'in_progress') return 0
  if (appt.status === 'waiting') return 100
  if (!appt.startedAt) return 100
  const mins = (Date.now() - new Date(appt.startedAt).getTime()) / 60000
  return mins < REFUND_WINDOW_MINUTES ? 50 : 0
}

export const LEGAL_NOTE =
  'التفسيرات المقدمة هي اجتهادات رمزية ونفسية ولا تُعد تنبؤاً بالمستقبل.'
