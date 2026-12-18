import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { BookOpen, ChevronLeft, Loader2, Sparkles, Trash2 } from 'lucide-react'
import { useLiveShared } from '../lib/useLive'
import { auth } from '../lib/auth'
import { POSTS, LEGAL_NOTE } from '../constants'

export default function Blog() {
  const { data, loading } = useLiveShared(POSTS, { order: '-createdAt' })
  const [deleting, setDeleting] = useState(false)

  const posts = useMemo(
    () =>
      (data || [])
        .filter((p) => p && p.published !== false && (p.title || '').trim())
        .sort((a, b) => String(b.createdAt || '').localeCompare(String(a.createdAt || ''))),
    [data],
  )

  async function deleteAccount() {
    if (!auth.isAuthenticated()) {
      await auth.signIn()
      return
    }
    if (!window.confirm('متأكد؟ رح ينحذف حسابك نهائياً وما في تراجع.')) return
    setDeleting(true)
    try {
      await auth.deleteAccount()
      alert('تم حذف حسابك نهائياً.')
    } catch (e) {
      alert(e?.message || 'تعذّر حذف الحساب، جرّب مرة تانية.')
    } finally {
      setDeleting(false)
    }
  }

  return (
    <div className="space-y-5">
      <header className="fade-up">
        <div className="flex items-center gap-2 text-primary/80 text-xs">
          <BookOpen size={13} /> المدونة
        </div>
        <h2 className="font-display text-2xl md:text-3xl text-white/95 mt-1.5">
          مقالات في تفسير الأحلام
        </h2>
        <p className="text-white/45 text-[13px] mt-1.5 leading-relaxed">
          رموز المنام ومعانيها، وكيف تقرأ حلمك بعين مطمئنة.
        </p>
      </header>

      {loading ? (
        <div className="flex justify-center py-16 text-primary/70">
          <Loader2 className="animate-spin" />
        </div>
      ) : posts.length === 0 ? (
        <div className="card p-10 text-center fade-up">
          <div className="w-16 h-16 mx-auto rounded-full bg-primary/10 border border-primary/25 grid place-items-center">
            <Sparkles size={24} className="text-primary" />
          </div>
          <h3 className="font-display text-xl text-white/90 mt-4">المدونة قيد الإعداد</h3>
          <p className="text-white/40 text-[13px] mt-2 leading-relaxed max-w-sm mx-auto">
            تُنشر المقالات هنا قريباً. حتى ذلك الحين يمكنك تفسير حلمك مباشرة من الصفحة الرئيسية.
          </p>
          <Link
            to="/"
            className="btn-gold inline-flex mt-5 rounded-full px-6 min-h-[46px] items-center font-bold text-[13px]"
          >
            اكتب حلمك
          </Link>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {posts.map((p, i) => (
            <Link
              key={p.id}
              to={'/blog/' + p.id}
              className="card block p-4 md:p-5 hover:border-primary/35 transition-colors fade-up"
              style={{ animationDelay: `${Math.min(i, 6) * 45}ms` }}
            >
              {p.category && (
                <span className="inline-flex items-center rounded-full px-2.5 py-0.5 text-[10.5px] bg-primary/10 border border-primary/25 text-primary/90">
                  {p.category}
                </span>
              )}
              <h3 className="font-display text-lg text-white/95 mt-2 leading-snug">{p.title}</h3>
              <p className="text-white/45 text-[12.5px] mt-2 leading-relaxed line-clamp-3">
                {p.excerpt || String(p.body || '').slice(0, 130)}
              </p>
              <div className="flex items-center justify-between mt-3 text-[11px] text-white/30">
                <span>{String(p.createdAt || '').slice(0, 10)}</span>
                <span className="inline-flex items-center gap-1 text-primary/80">
                  اقرأ المقال <ChevronLeft size={13} />
                </span>
              </div>
            </Link>
          ))}
        </div>
      )}

      <p className="text-[11px] leading-relaxed text-white/28 text-center">{LEGAL_NOTE}</p>

      <div className="pt-2 pb-4 text-center">
        <button
          onClick={deleteAccount}
          disabled={deleting}
          className="inline-flex items-center gap-1.5 text-[12px] text-red-300/80 border border-red-300/25 rounded-full px-4 min-h-[40px] disabled:opacity-60"
        >
          {deleting ? <Loader2 size={13} className="animate-spin" /> : <Trash2 size={13} />}
          حذف الحساب نهائياً
        </button>
      </div>
    </div>
  )
}
