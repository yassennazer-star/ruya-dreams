import { useMemo, useState } from 'react'
import {
  BookOpen,
  Plus,
  Pencil,
  Trash2,
  Loader2,
  X,
  Save,
  Eye,
  EyeOff,
} from 'lucide-react'
import { db } from '../lib/db'
import { useLiveShared } from '../lib/useLive'
import { POSTS, GROUP } from '../constants'

const emptyForm = { title: '', category: '', excerpt: '', body: '', published: true }

const newId = () => 'post' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6)

export default function BlogPanel({ onToast }) {
  const { data, loading } = useLiveShared(POSTS, { order: '-createdAt' })
  const [form, setForm] = useState(emptyForm)
  const [editingId, setEditingId] = useState('')
  const [open, setOpen] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  const posts = useMemo(
    () =>
      (data || []).slice().sort((a, b) =>
        String(b.createdAt || '').localeCompare(String(a.createdAt || '')),
      ),
    [data],
  )

  function flash(msg) {
    if (onToast) onToast(msg)
  }

  function startNew() {
    setForm(emptyForm)
    setEditingId('')
    setError('')
    setOpen(true)
  }

  function startEdit(post) {
    setForm({
      title: post.title || '',
      category: post.category || '',
      excerpt: post.excerpt || '',
      body: post.body || '',
      published: post.published !== false,
    })
    setEditingId(post.id)
    setError('')
    setOpen(true)
  }

  async function save() {
    if (form.title.trim().length < 3) {
      setError('اكتب عنواناً للمقال (٣ أحرف على الأقل).')
      return
    }
    if (form.body.trim().length < 20) {
      setError('نص المقال قصير جداً — اكتب فقرة واحدة على الأقل.')
      return
    }
    setBusy(true)
    setError('')
    const payload = {
      title: form.title.trim(),
      category: form.category.trim(),
      excerpt: form.excerpt.trim(),
      body: form.body.trim(),
      published: !!form.published,
      updatedAt: new Date().toISOString(),
    }
    try {
      if (editingId) {
        await db.updateShared(POSTS, editingId, payload, { groupId: GROUP })
      } else {
        await db.insertShared(
          POSTS,
          { ...payload, createdAt: new Date().toISOString() },
          newId(),
          { groupId: GROUP, visibleTo: 'public' },
        )
      }
      setOpen(false)
      setForm(emptyForm)
      setEditingId('')
      flash(editingId ? 'تم تحديث المقال.' : 'نُشر المقال في المدونة.')
    } catch (e) {
      setError(e?.say || 'تعذّر حفظ المقال. حاول مرة أخرى.')
    } finally {
      setBusy(false)
    }
  }

  async function togglePublish(post) {
    try {
      await db.updateShared(
        POSTS,
        post.id,
        { published: post.published === false, updatedAt: new Date().toISOString() },
        { groupId: GROUP },
      )
      flash(post.published === false ? 'المقال ظاهر الآن للجميع.' : 'أُخفي المقال من المدونة.')
    } catch (e) {
      flash(e?.say || 'تعذّر تغيير حالة النشر.')
    }
  }

  async function remove(post) {
    const ok = typeof window !== 'undefined'
      ? window.confirm(`حذف مقال «${post.title}»؟ لا يمكن التراجع من داخل التطبيق.`)
      : true
    if (!ok) return
    try {
      await db.deleteShared(POSTS, post.id, { groupId: GROUP })
      flash('حُذف المقال.')
    } catch (e) {
      flash(e?.say || 'تعذّر حذف المقال.')
    }
  }

  return (
    <div className="space-y-4">
      <section className="card p-4 md:p-5">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h3 className="font-display text-lg text-white/95 flex items-center gap-2">
              <BookOpen size={16} className="text-primary" /> لوحة المدونة
            </h3>
            <p className="text-[11.5px] text-white/40 mt-1 leading-relaxed">
              اكتب مقالات عن تفسير الأحلام والرموز — تظهر لجميع المستخدمين في صفحة «المدونة»
              مباشرة بعد النشر.
            </p>
          </div>
          <button
            onClick={startNew}
            className="btn-gold rounded-full px-4 min-h-[42px] flex items-center gap-1.5 text-[12.5px] font-bold shrink-0"
          >
            <Plus size={15} /> مقال جديد
          </button>
        </div>
      </section>

      {loading ? (
        <div className="flex justify-center py-14 text-primary/70">
          <Loader2 className="animate-spin" />
        </div>
      ) : posts.length === 0 ? (
        <div className="card p-8 text-center">
          <BookOpen size={22} className="mx-auto text-primary/60" />
          <p className="text-white/45 text-[13px] mt-3 leading-relaxed">
            لا مقالات بعد. اكتب أول مقال ليقرأه زوّار التطبيق.
          </p>
        </div>
      ) : (
        <div className="space-y-2.5">
          {posts.map((p) => (
            <article key={p.id} className="card p-4">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <h4 className="text-white/90 text-[14.5px] font-semibold truncate">
                      {p.title}
                    </h4>
                    <span
                      className={[
                        'inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] border',
                        p.published === false
                          ? 'bg-white/5 border-white/15 text-white/45'
                          : 'bg-emerald-400/10 border-emerald-300/25 text-emerald-200/90',
                      ].join(' ')}
                    >
                      {p.published === false ? <EyeOff size={9} /> : <Eye size={9} />}
                      {p.published === false ? 'مخفي' : 'منشور'}
                    </span>
                  </div>
                  {p.category && (
                    <p className="text-[10.5px] text-primary/60 mt-1">{p.category}</p>
                  )}
                  <p className="text-[11.5px] text-white/40 mt-1 line-clamp-2 leading-relaxed">
                    {p.excerpt || p.body}
                  </p>
                  <p className="text-[10.5px] text-white/25 mt-1.5">
                    {String(p.createdAt || p.updatedAt || '').slice(0, 10)}
                  </p>
                </div>
                <div className="flex flex-col gap-1.5 shrink-0">
                  <button
                    onClick={() => startEdit(p)}
                    className="w-9 h-9 rounded-xl bg-white/5 border border-white/10 grid place-items-center text-primary/85 hover:bg-primary/15 transition-colors"
                    aria-label="تعديل"
                  >
                    <Pencil size={13} />
                  </button>
                  <button
                    onClick={() => togglePublish(p)}
                    className="w-9 h-9 rounded-xl bg-white/5 border border-white/10 grid place-items-center text-white/60 hover:bg-white/10 transition-colors"
                    aria-label="تغيير حالة النشر"
                  >
                    {p.published === false ? <Eye size={13} /> : <EyeOff size={13} />}
                  </button>
                  <button
                    onClick={() => remove(p)}
                    className="w-9 h-9 rounded-xl bg-red-500/10 border border-red-400/25 grid place-items-center text-red-300/80 hover:bg-red-500/20 transition-colors"
                    aria-label="حذف"
                  >
                    <Trash2 size={13} />
                  </button>
                </div>
              </div>
            </article>
          ))}
        </div>
      )}

      {open && (
        <section className="card p-4 md:p-5 border-primary/30">
          <div className="flex items-center justify-between">
            <h4 className="font-display text-base text-primary">
              {editingId ? 'تعديل المقال' : 'مقال جديد'}
            </h4>
            <button
              onClick={() => setOpen(false)}
              className="w-9 h-9 rounded-full bg-white/5 grid place-items-center text-white/60 hover:text-white"
              aria-label="إغلاق"
            >
              <X size={15} />
            </button>
          </div>

          <div className="space-y-3 mt-3">
            <div>
              <label className="block text-[11.5px] text-white/50 mb-1.5">العنوان</label>
              <input
                value={form.title}
                onChange={(e) => setForm({ ...form, title: e.target.value })}
                placeholder="مثال: رمز الماء في المنام"
                className="w-full bg-white/[0.04] border border-white/10 rounded-xl px-3.5 min-h-[46px] text-[14px] text-white/90 outline-none focus:border-primary/50"
              />
            </div>
            <div>
              <label className="block text-[11.5px] text-white/50 mb-1.5">
                التصنيف (اختياري)
              </label>
              <input
                value={form.category}
                onChange={(e) => setForm({ ...form, category: e.target.value })}
                placeholder="رموز الأحلام"
                className="w-full bg-white/[0.04] border border-white/10 rounded-xl px-3.5 min-h-[46px] text-[14px] text-white/90 outline-none focus:border-primary/50"
              />
            </div>
            <div>
              <label className="block text-[11.5px] text-white/50 mb-1.5">
                مقتطف قصير (اختياري)
              </label>
              <input
                value={form.excerpt}
                onChange={(e) => setForm({ ...form, excerpt: e.target.value })}
                placeholder="سطر يظهر في قائمة المقالات"
                className="w-full bg-white/[0.04] border border-white/10 rounded-xl px-3.5 min-h-[46px] text-[14px] text-white/90 outline-none focus:border-primary/50"
              />
            </div>
            <div>
              <label className="block text-[11.5px] text-white/50 mb-1.5">نص المقال</label>
              <textarea
                value={form.body}
                onChange={(e) => setForm({ ...form, body: e.target.value })}
                rows={9}
                placeholder="اكتب المقال… افصل الفقرات بسطر فارغ."
                className="w-full resize-none bg-white/[0.04] border border-white/10 rounded-xl p-3.5 text-[14px] leading-relaxed text-white/90 outline-none focus:border-primary/50"
              />
            </div>

            <button
              onClick={() => setForm({ ...form, published: !form.published })}
              className="flex items-center gap-2.5 text-[12.5px] text-white/70 min-h-[40px]"
            >
              <span
                className={[
                  'w-10 h-6 rounded-full border relative transition-colors',
                  form.published
                    ? 'bg-primary/30 border-primary/50'
                    : 'bg-white/5 border-white/15',
                ].join(' ')}
              >
                <span
                  className={[
                    'absolute top-1/2 -translate-y-1/2 w-4 h-4 rounded-full transition-all',
                    form.published ? 'bg-primary right-1' : 'bg-white/40 right-5',
                  ].join(' ')}
                />
              </span>
              نشر المقال الآن
            </button>

            {error && (
              <p className="text-[12px] text-red-300 bg-red-500/10 border border-red-400/25 rounded-xl px-3 py-2">
                {error}
              </p>
            )}

            <button
              onClick={save}
              disabled={busy}
              className="btn-gold w-full rounded-2xl min-h-[50px] flex items-center justify-center gap-2 font-bold text-[14px] disabled:opacity-60"
            >
              {busy ? <Loader2 size={17} className="animate-spin" /> : <Save size={17} />}
              {busy ? 'جارٍ الحفظ…' : 'حفظ المقال'}
            </button>
          </div>
        </section>
      )}
    </div>
  )
}
