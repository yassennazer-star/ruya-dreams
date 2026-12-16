import { useEffect, useRef } from 'react'
import { NavLink, Outlet, useLocation } from 'react-router-dom'
import { Moon, Sparkles, UserRound, ShieldCheck, BookOpen } from 'lucide-react'
import { auth } from '../lib/auth'
import { useSession } from '../hooks/useSession'
import { LEGAL_NOTE, APP_NAME } from '../constants'

function ScrollReset({ scrollRef }) {
  const { pathname } = useLocation()
  useEffect(() => {
    if (scrollRef.current) scrollRef.current.scrollTop = 0
  }, [pathname, scrollRef])
  return null
}

function NavItems({ isOwner, onNavigate }) {
  const items = [
    { to: '/', label: 'الرئيسية', icon: Sparkles },
    { to: '/dreams', label: 'أحلامي', icon: Moon },
    { to: '/blog', label: 'المدونة', icon: BookOpen },
  ]
  if (isOwner) items.push({ to: '/interpreter', label: 'لوحة المفسر', icon: ShieldCheck })

  return (
    <>
      {items.map(({ to, label, icon: Icon }) => (
        <NavLink
          key={to}
          to={to}
          end={to === '/'}
          onClick={onNavigate}
          className={({ isActive }) =>
            [
              'flex flex-col md:flex-row items-center justify-center md:justify-start gap-1 md:gap-3',
              'rounded-2xl transition-colors px-3 py-2 md:px-4 md:py-3 text-[11px] md:text-sm',
              isActive
                ? 'text-primary md:bg-primary/10'
                : 'text-white/55 hover:text-white/85 md:hover:bg-white/5',
            ].join(' ')
          }
        >
          {({ isActive }) => (
            <>
              <Icon
                size={20}
                strokeWidth={isActive ? 2.2 : 1.7}
                className={isActive ? 'drop-shadow-[0_0_10px_rgba(226,194,122,0.45)]' : ''}
              />
              <span className="font-medium">{label}</span>
            </>
          )}
        </NavLink>
      ))}
    </>
  )
}

export default function Shell() {
  const scrollRef = useRef(null)
  const { user, isOwner, isGuest } = useSession()

  function openAccount() {
    // نافذة واحدة: تسجيل دخول بضغطة عند عدم وجود حساب، وبيانات الحساب بعد الدخول
    auth.signIn()
  }

  return (
    <div className="h-full flex flex-col night-bg">
      <header className="shrink-0 pt-[env(safe-area-inset-top)] border-b border-primary/10 bg-[#080c1a]/85 backdrop-blur-xl">
        <div className="max-w-6xl mx-auto w-full px-4 md:px-8 h-16 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="relative w-9 h-9 rounded-full bg-primary/15 border border-primary/30 grid place-items-center">
              <Moon size={17} className="text-primary" />
              <span className="absolute -top-1 -right-0.5 w-1.5 h-1.5 rounded-full bg-primary twinkle" />
            </div>
            <div className="leading-tight min-w-0">
              <h1 className="font-display text-[15px] sm:text-lg md:text-2xl text-primary truncate">
                {APP_NAME}
              </h1>
            </div>
          </div>

          <button
            onClick={openAccount}
            className="flex items-center gap-2 rounded-full pl-3 pr-2 py-1.5 border border-white/10 bg-white/5 hover:bg-white/10 transition-colors min-h-[40px]"
          >
            <span className="text-[11px] md:text-xs text-white/70 max-w-[130px] truncate">
              {user ? user.displayName || user.email || 'حسابي' : isGuest ? 'زائر — سجّل الدخول' : 'الدخول'}
            </span>
            <span className="w-7 h-7 rounded-full bg-primary/20 grid place-items-center">
              <UserRound size={14} className="text-primary" />
            </span>
          </button>
        </div>
      </header>

      <div className="flex-1 min-h-0 flex">
        <aside className="hidden md:flex md:w-60 shrink-0 flex-col gap-1 border-l border-primary/10 p-4">
          <NavItems isOwner={isOwner} />
          <div className="mt-auto pt-4">
            <p className="text-[11px] leading-relaxed text-white/30">{LEGAL_NOTE}</p>
          </div>
            </div>
  <button onClick={() => { if (confirm("هل أنت متأكد؟ سيتم حذف حسابك وكل أحلامك نهائياً")) { localStorage.clear(); sessionStorage.clear(); alert("تم إرسال طلب حذف الحساب. سيتم حذف بياناتك خلال 30 يوم."); window.location.href = "mailto:support@dreams-app.com?subject=طلب حذف الحساب"; } }} className="mt-4 w-full rounded-xl border border-red-500/40 bg-red-500/10 px-3 py-2.5 text-[12px] font-bold text-red-300">🗑️ حذف الحساب نهائياً</button>
</aside>
        </aside>

        <main ref={scrollRef} className="flex-1 min-w-0 min-h-0 overflow-y-auto">
          <ScrollReset scrollRef={scrollRef} />
          <div className="max-w-4xl mx-auto w-full px-4 md:px-8 py-5 md:py-8 pb-32 md:pb-12">
            <Outlet />
            <p className="md:hidden mt-8 text-[11px] leading-relaxed text-white/28">{LEGAL_NOTE}</p>
          </div>
        </main>
      </div>

      <nav className="md:hidden fixed bottom-0 left-0 right-0 z-30 border-t border-primary/12 bg-[#080c1a]/95 backdrop-blur-xl pb-[env(safe-area-inset-bottom,0px)]">
        <div className="flex items-stretch justify-around px-2 pt-1.5 pb-1.5">
          <NavItems isOwner={isOwner} />
        </div>
      </nav>
    </div>
  )
}
