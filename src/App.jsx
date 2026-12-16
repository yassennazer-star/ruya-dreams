import { useEffect } from 'react'
import { HashRouter, Routes, Route, Navigate } from 'react-router-dom'
import { Moon, Loader2 } from 'lucide-react'
import Shell from './components/Shell'
import Welcome from './pages/Welcome'
import Home from './pages/Home'
import Review from './pages/Review'
import Watch from './pages/Watch'
import Payment from './pages/Payment'
import MyDreams from './pages/MyDreams'
import DreamDetail from './pages/DreamDetail'
import Interpreter from './pages/Interpreter'
import Blog from './pages/Blog'
import BlogPost from './pages/BlogPost'
import LiveChat from './pages/LiveChat'
import { useSession } from './hooks/useSession'

function Splash() {
  return (
    <div className="h-full grid place-items-center night-bg">
      <div className="text-center">
        <Moon size={34} className="text-primary mx-auto twinkle" strokeWidth={1.4} />
        <Loader2 size={18} className="animate-spin text-primary/50 mx-auto mt-4" />
      </div>
    </div>
  )
}

function Root() {
  const { ready, isAuthenticated, isGuest, enterAsGuest } = useSession()

  if (!ready) return <Splash />
  if (!isAuthenticated && !isGuest) return <Welcome onGuest={enterAsGuest} />

  return (
    <Routes>
      <Route path="/live-chat/:id" element={<LiveChat />} />
      <Route element={<Shell />}>
        <Route path="/" element={<Home />} />
        <Route path="/review" element={<Review />} />
        <Route path="/watch" element={<Watch />} />
        <Route path="/pay" element={<Payment />} />
        <Route path="/dreams" element={<MyDreams />} />
        <Route path="/dream/:id" element={<DreamDetail />} />
        <Route path="/blog" element={<Blog />} />
        <Route path="/blog/:id" element={<BlogPost />} />
        <Route path="/interpreter" element={<Interpreter />} />
        <Route path="/admin-7896" element={<Interpreter />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Route>
    </Routes>
  )
}

export default function App() {
  useEffect(() => {
    document.documentElement.lang = 'ar'
    document.documentElement.dir = 'rtl'
  }, [])

  return (
    <HashRouter>
      <Root />
    </HashRouter>
  )
}
