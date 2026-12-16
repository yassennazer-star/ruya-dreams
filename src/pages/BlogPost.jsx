import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { ArrowRight, BookOpen, Check, Loader2, Share2 } from 'lucide-react'
import { db } from '../lib/db'
import { POSTS, LEGAL_NOTE } from '../constants'

export default function BlogPost() {
  const { id } = useParams()
  const [post, setPost] = useState(null)
  const [loading, setLoading] = useState(true)
  const [copied, setCopied] = useState(false)

  useEffect(() => {
    let alive = true
    setLoading(true)
    db.getShared(POSTS, id)
      .then((row) => {
        if (alive) setPost(row)
      })
      .catch(() => {})
      .finally(() => {
        if (alive) setLoading(false)
      })
    return () => {
      alive = false
    }
  }, [id])

  async function sharePost() {
    if (!post) return
    const body = `${post.title}\n\n${post.body || ''}\n\n— رؤيا | تفسير الأحلام\n${LEGAL_NOTE}`
    try {
      if (navigator.share) {
        await navigator.share({ title: post.title, text: body })
        return
      }
      await navigator.clipboard.writeText(body)
      setCopied(true)
      setTimeout(() => setCopied(false), 1800)
    } catch {}
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center py-24 text-primary/70">
        <Loader2 className="animate-spin" />
      </div>
    )
  }

  if (!post) {
    return (
      <div className="card p-10 text-center max-w-xl mx-auto">
        <BookOpen size={24} className="mx-auto text-primary/70" />
        <h3 className="font-display text-xl text-white/90 mt-3">لم نجد هذا المقال</h3>
        <p className="text-white/40 text-[13px] mt-2">قد يكون أُخفي أو حُذف من المدونة.</p>
        <Link
          to="/blog"
          className="btn-gold inline-flex mt-5 rounded-full px-6 min-h-[46px] items-center font-bold text-[13px]"
        >
          كل المقالات
        </Link>
      </div>
    )
  }

  return (
    <div className="space-y-4 max-w-2xl">
      <div className="flex items-center justify-between">
        <Link
          to="/blog"
          className="inline-flex items-center gap-1.5 text-[13px] text-white/50 hover:text-white/80 min-h-[44px]"
        >
          <ArrowRight size={16} /> المدونة
        </Link>
        <button
          onClick={sharePost}
          className="inline-flex items-center gap-1.5 text-[12px] text-primary/90 border border-primary/30 rounded-full px-3.5 min-h-[38px] hover:bg-primary/10 transition-colors"
        >
          {copied ? <Check size={14} /> : <Share2 size={14} />}
          {copied ? 'تم النسخ' : 'مشاركة'}
        </button>
      </div>

      <article className="card p-5 md:p-7 fade-up">
        {post.category && (
          <span className="inline-flex items-center rounded-full px-2.5 py-0.5 text-[10.5px] bg-primary/10 border border-primary/25 text-primary/90">
            {post.category}
          </span>
        )}
        <h1 className="font-display text-2xl md:text-3xl text-white/95 mt-2.5 leading-snug">
          {post.title}
        </h1>
        <p className="text-[11px] text-white/30 mt-2">
          {String(post.createdAt || post.updatedAt || '').slice(0, 10)}
        </p>
        <div className="gold-line my-4" />
        <div className="text-white/80 text-[15px] leading-loose whitespace-pre-line">
          {post.body}
        </div>
        <p className="mt-6 text-[11px] leading-relaxed text-white/28">{LEGAL_NOTE}</p>
      </article>
    </div>
  )
}
