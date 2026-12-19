// Auth helper, Google sign-in via Firebase. Guest (anonymous) by default. No passwords.
const CONFIG = {
  apiKey: "AIzaSyCoE-h12h0yVdkPN8k_dOuDXkYRqirYt4M",
  authDomain: "drem-dd638.firebaseapp.com",
  projectId: "drem-dd638",
}
const OWNER_EMAILS = ["yassennazer@gmail.com"]
const USER_KEY = "__ruya_auth_user"
const listeners = new Set()
let currentUser = null
try {
  const raw = localStorage.getItem(USER_KEY)
  currentUser = raw ? JSON.parse(raw) : null
} catch { currentUser = null }
let fb = null
let token = null
let initPromise = null
let signingInGuest = false

function notify(user) {
  for (const fn of listeners) {
    try { fn(user) } catch (err) { console.error("[auth]", err) }
  }
}
function setUser(u) {
  currentUser = u
  if (u) localStorage.setItem(USER_KEY, JSON.stringify(u))
  else localStorage.removeItem(USER_KEY)
  notify(currentUser)
}
function toUser(u) {
  return {
    id: u.uid,
    email: u.email || null,
    displayName: u.displayName || u.email || "ضيف",
    avatarUrl: u.photoURL || null,
    isAnonymous: !!u.isAnonymous,
  }
}
function init() {
  if (fb) return Promise.resolve(fb)
  if (initPromise) return initPromise
  initPromise = (async () => {
    const appMod = await import(/* @vite-ignore */ "https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js")
    const authMod = await import(/* @vite-ignore */ "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js")
    const app = appMod.initializeApp(CONFIG)
    const auth = authMod.getAuth(app)
    fb = { auth, ...authMod }
    authMod.onAuthStateChanged(auth, async (u) => {
      if (u) {
        token = await u.getIdToken().catch(() => null)
        setUser(toUser(u))
      } else if (!signingInGuest) {
        signingInGuest = true
        try {
          await authMod.signInAnonymously(auth)
        } catch (err) {
          console.error("[auth] guest", err)
          token = null
          setUser(null)
        } finally {
          signingInGuest = false
        }
      }
    })
    await authMod.getRedirectResult(auth).catch((err) => console.error("[auth] redirect", err))
    return fb
  })()
  return initPromise
}
init().catch((err) => console.error("[auth] init", err))

function showModal() {
  return new Promise((resolve) => {
    const wrap = document.createElement("div")
    wrap.dir = "rtl"
    wrap.style.cssText = "position:fixed;inset:0;background:rgba(5,10,30,.75);z-index:99999;display:flex;align-items:center;justify-content:center;padding:16px;font-family:sans-serif"
    wrap.innerHTML = `
      <div style="background:#0b1530;color:#fff;border:1px solid #c9a227;border-radius:16px;padding:24px;width:100%;max-width:360px;text-align:center">
        <h2 style="margin:0 0 4px;color:#e8c766">رؤيا</h2>
        <p style="margin:0 0 18px;opacity:.85">سجّل دخولك بحساب جوجل</p>
        <button id="r-google" style="width:100%;padding:13px;border:0;border-radius:10px;background:#fff;color:#222;font-weight:bold;font-size:16px">الدخول بحساب Google</button>
        <p id="r-err" style="color:#ff8a8a;min-height:20px;margin:10px 0 0;font-size:14px"></p>
        <button id="r-close" style="width:100%;padding:8px;border:0;background:none;color:#99a">إلغاء</button>
      </div>`
    document.body.appendChild(wrap)
    const $ = (id) => wrap.querySelector(id)
    const close = (val) => { wrap.remove(); resolve(val) }
    $("#r-close").onclick = () => close(currentUser)
    $("#r-google").onclick = async () => {
      $("#r-err").textContent = ""
      $("#r-google").disabled = true
      try {
        const { auth, GoogleAuthProvider, signInWithPopup, signInWithRedirect, linkWithPopup } = await init()
        const provider = new GoogleAuthProvider()
        try {
          let result
          if (auth.currentUser && auth.currentUser.isAnonymous) {
            try {
              result = await linkWithPopup(auth.currentUser, provider)
            } catch (err) {
              if (String(err.code).includes("credential-already-in-use") || String(err.code).includes("email-already-in-use")) {
                result = await signInWithPopup(auth, provider)
              } else throw err
            }
          } else {
            result = await signInWithPopup(auth, provider)
          }
          token = await result.user.getIdToken().catch(() => null)
          setUser(toUser(result.user))
        } catch (err) {
          if (String(err.code).includes("popup")) {
            await signInWithRedirect(auth, provider)
            return
          }
          throw err
        }
        close(currentUser)
      } catch (err) {
        console.error("[auth]", err)
        $("#r-err").textContent = err.code || err.message || "ما زبط الدخول، جرّب مرة تانية"
        $("#r-google").disabled = false
      }
    }
  })
}

export const auth = {
  async signIn() {
    if (currentUser && !currentUser.isAnonymous) return currentUser
    return showModal()
  },
  async signOut() {
    try {
      const { auth, signOut } = await init()
      await signOut(auth)
    } catch {}
    token = null
    setUser(null)
  },
  async deleteAccount() {
    const { auth, deleteUser, GoogleAuthProvider, reauthenticateWithPopup } = await init()
    if (!auth.currentUser) throw new Error("سجّل دخولك أولاً")
    try {
      await deleteUser(auth.currentUser)
    } catch (err) {
      if (String(err.code).includes("requires-recent-login") && !auth.currentUser.isAnonymous) {
        await reauthenticateWithPopup(auth.currentUser, new GoogleAuthProvider())
        await deleteUser(auth.currentUser)
      } else throw err
    }
    token = null
    setUser(null)
  },
  getCurrentUser() { return currentUser },
  isAuthenticated() { return !!currentUser },
  isGuest() { return !!currentUser && !!currentUser.isAnonymous },
  onAuthChange(callback) {
    listeners.add(callback)
    try { callback(currentUser) } catch {}
    return () => listeners.delete(callback)
  },
  isAppOwner() {
    return !!currentUser && OWNER_EMAILS.includes(currentUser.email)
  },
  getToken() { return token },
}

export function adoptSession(user) {
  setUser(user)
}
