import { useEffect, useState } from 'react'
import { auth } from '../lib/auth'
import { GUEST_KEY } from '../constants'

export function useSession() {
  const [user, setUser] = useState(() => auth.getCurrentUser())
  const [ready, setReady] = useState(false)
  const [guest, setGuest] = useState(() => {
    try {
      return localStorage.getItem(GUEST_KEY) === '1'
    } catch {
      return false
    }
  })

  useEffect(() => {
    const unsub = auth.onAuthChange((u) => {
      setUser(u)
      setReady(true)
    })
    // safety: never leave the app stuck on the splash if no event fires
    const t = setTimeout(() => setReady(true), 400)
    return () => {
      clearTimeout(t)
      if (typeof unsub === 'function') unsub()
    }
  }, [])

  function enterAsGuest() {
    try {
      localStorage.setItem(GUEST_KEY, '1')
    } catch {}
    setGuest(true)
  }

  function leaveGuest() {
    try {
      localStorage.removeItem(GUEST_KEY)
    } catch {}
    setGuest(false)
  }

  return {
    user,
    ready,
    isAuthenticated: !!user,
    isGuest: !user && guest,
    isOwner: !!user && auth.isAppOwner(),
    enterAsGuest,
    leaveGuest,
  }
}
