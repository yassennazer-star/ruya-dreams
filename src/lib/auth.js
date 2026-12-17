// Auth helper, Firebase email authentication.
// Same interface the app already uses: signIn, signOut,
// getCurrentUser, isAuthenticated, onAuthChange, isAppOwner, getToken.

const API_KEY = "AIzaSyCoE-h12h0yVdkPN8k_dOuDXkYRqirYt4M"
const OWNER_EMAILS = []

const TOKEN_KEY = "__ruya_auth_token"
const REFRESH_KEY = "__ruya_auth_refresh"
const USER_KEY = "__ruya_auth_user"

const listeners = new Set()
let currentUser = null
try {
  const raw = localStorage.getItem(USER_KEY)
  currentUser = raw ? JSON.parse(raw) : null
} catch { currentUser = null }

function notify(user) {
  for (const fn of listeners) {
    try { fn(user) } catch (err) { console.error("[auth]", err) }
  }
}

function saveSession(data, displayName) {
  currentUser = {
    id: data.localId,
    email: data.email,
    displayName: displayName || data.displayName || data.email.split("@")[0],
    avatarUrl: null,
  }
  localStorage.setItem(TOKEN_KEY, data.idToken)
  localStorage.setItem(REFRESH_KEY, data.refreshToken)
  localStorage.setItem(USER_KEY, JSON.stringify(currentUser))
  notify(currentUser)
  return currentUser
}

async function firebaseCall(action, body) {
  const res = await fetch(
    "https://identitytoolkit.googleapis.com/v1/accounts:" + action + "?key=" + API_KEY,
    { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) }
  )
  const data = await res.json()
  if (!res.ok) throw new Error(data?.error?.message || "ERROR")
  return data
}

const ERRORS = {
  EMAIL_EXISTS: "هاد الإيميل مسجل من قبل، جرّب تسجيل الدخول",
  INVALID_LOGIN_CREDENTIALS: "الإيميل أو كلمة السر غلط",
  INVALID_PASSWORD: "كلمة السر غلط",
  EMAIL_NOT_FOUND: "ما في حساب بهاد الإيميل، اعمل حساب جديد",
  WEAK_PASSWORD: "كلمة السر قصيرة، خليها 6 أحرف على الأقل",
  INVALID_EMAIL: "صيغة الإيميل مو صحيحة",
}

function showModal() {
  return new Promise((resolve) => {
    let mode = "in"
    const wrap = document.createElement("div")
    wrap.dir = "rtl"
    wrap.style.cssText = "position:fixed;inset:0;background:rgba(5,10,30,.75);z-index:99999;display:flex;align-items:center;justify-content:center;padding:16px;font-family:sans-serif"
    wrap.innerHTML = `
      <div style="background:#0b1530;color:#fff;border:1px solid #c9a227;border-radius:16px;padding:24px;width:100%;max-width:360px">
        <h2 style="margin:0 0 4px;color:#e8c766;text-align:center">رؤيا</h2>
        <p id="r-title" style="text-align:center;margin:0 0 16px;opacity:.85">تسجيل الدخول</p>
        <input id="r-name" placeholder="الاسم" style="display:none;width:100%;box-sizing:border-box;margin-bottom:10px;padding:12px;border-radius:10px;border:1px solid #334;background:#101c3f;color:#fff">
        <input id="r-email" type="email" placeholder="الإيميل" style="width:100%;box-sizing:border-box;margin-bottom:10px;padding:12px;border-radius:10px;border:1px solid #334;background:#101c3f;color:#fff">
        <input id="r-pass" type="password" placeholder="كلمة السر" style="width:100%;box-sizing:border-box;margin-bottom:10px;padding:12px;border-radius:10px;border:1px solid #334;background:#101c3f;color:#fff">
        <p id="r-err" style="color:#ff8a8a;min-height:20px;margin:0 0 8px;font-size:14px"></p>
        <button id="r-go" style="width:100%;padding:13px;border:0;border-radius:10px;background:#c9a227;color:#0b1530;font-weight:bold;font-size:16px">دخول</button>
        <button id="r-switch" style="width:100%;padding:10px;border:0;background:none;color:#e8c766">ما عندي حساب، إنشاء حساب</button>
        <button id="r-close" style="width:100%;padding:6px;border:0;background:none;color:#99a">إلغاء</button>
      </div>`
    document.body.appendChild(wrap)
    const $ = (id) => wrap.querySelector(id)
    const close = (val) => { wrap.remove(); resolve(val) }
    $("#r-close").onclick = () => close(null)
    $("#r-switch").onclick = () => {
      mode = mode === "in" ? "up" : "in"
      $("#r-title").textContent = mode === "in" ? "تسجيل الدخول" : "إنشاء حساب جديد"
      $("#r-go").textContent = mode === "in" ? "دخول" : "إنشاء الحساب"
      $("#r-name").style.display = mode === "up" ? "block" : "none"
      $("#r-switch").textContent = mode === "in" ? "ما عندي حساب، إنشاء حساب" : "عندي حساب، تسجيل الدخول"
      $("#r-err").textContent = ""
    }
    $("#r-go").onclick = async () => {
      const email = $("#r-email").value.trim()
      const password = $("#r-pass").value
      const name = $("#r-name").value.trim()
      $("#r-err").textContent = ""
      $("#r-go").disabled = true
      try {
        const action = mode === "in" ? "signInWithPassword" : "signUp"
        const data = await firebaseCall(action, { email, password, returnSecureToken: true })
        close(saveSession(data, name))
      } catch (err) {
        const key = Object.keys(ERRORS).find((k) => err.message.includes(k))
        $("#r-err").textContent = key ? ERRORS[key] : "صار خطأ، جرّب مرة تانية"
        $("#r-go").disabled = false
      }
    }
  })
}

export const auth = {
  async signIn() {
    if (currentUser) return currentUser
    return showModal()
  },
  signOut() {
    localStorage.removeItem(TOKEN_KEY)
    localStorage.removeItem(REFRESH_KEY)
    localStorage.removeItem(USER_KEY)
    currentUser = null
    notify(null)
  },
  getCurrentUser() { return currentUser },
  isAuthenticated() { return !!currentUser && !!localStorage.getItem(TOKEN_KEY) },
  onAuthChange(callback) {
    listeners.add(callback)
    try { callback(currentUser) } catch {}
    return () => listeners.delete(callback)
  },
  isAppOwner() {
    return !!currentUser && OWNER_EMAILS.includes(currentUser.email)
  },
  getToken() { return localStorage.getItem(TOKEN_KEY) },
}

export function adoptSession(user) {
  currentUser = user
  notify(currentUser)
          }
