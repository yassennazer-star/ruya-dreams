import { createClient } from '@supabase/supabase-js'

const url = import.meta.env.VITE_SUPABASE_URL || 'https://jbbnbksbiknvddgbqpru.supabase.co'
const key = import.meta.env.VITE_SUPABASE_ANON_KEY || 'sb_publishable_UfiNbbNjQZEspuFXmWysvg_0ud53JIg'
export const supabase = createClient(url, key)

const uid = () => (crypto.randomUUID ? crypto.randomUUID() : Date.now() + '-' + Math.random().toString(36).slice(2))
const row = (r) => r ? { ...r.data, id: r.id, createdAt: r.data?.createdAt || r.created_at, updatedAt: r.updated_at } : null

function applyFilters(q, filters = {}) {
  for (const [k, v] of Object.entries(filters || {})) {
    if (v === undefined) continue
    if (k === 'id') { q = Array.isArray(v) ? q.in('id', v) : q.eq('id', v); continue }
    if (v && typeof v === 'object' && !Array.isArray(v)) {
      for (const [op, val] of Object.entries(v)) {
        const col = `data->>${k}`
        if (op === 'eq') q = q.eq(col, val)
        else if (op === 'neq') q = q.neq(col, val)
        else if (op === 'gt') q = q.gt(col, val)
        else if (op === 'gte') q = q.gte(col, val)
        else if (op === 'lt') q = q.lt(col, val)
        else if (op === 'lte') q = q.lte(col, val)
        else if (op === 'in') q = q.in(col, val)
        else if (op === 'contains') q = q.ilike(col, `%${val}%`)
      }
    } else if (Array.isArray(v)) q = q.in(`data->>${k}`, v)
    else if (v === null) q = q.is(`data->>${k}`, null)
    else q = q.eq(`data->>${k}`, String(v))
  }
  return q
}

async function select(collection, filters = {}, options = {}) {
  let q = supabase.from('app_records').select('*').eq('collection', collection)
  q = applyFilters(q, filters)
  const order = options.order || options.orderBy
  if (order) {
    const field = typeof order === 'string' ? order.replace(/^[-+]/, '') : order.field || order.column
    const asc = typeof order === 'string' ? !order.startsWith('-') : order.ascending !== false && order.direction !== 'desc'
    if (field === 'createdAt' || field === 'created_at') q = q.order('created_at', { ascending: asc })
    else if (field) q = q.order(`data->>${field}`, { ascending: asc })
  } else q = q.order('created_at', { ascending: false })
  q = q.limit(options.limit || 1000)
  const { data, error } = await q
  if (error) throw error
  return (data || []).map(row)
}

async function get(collection, id) {
  const { data, error } = await supabase.from('app_records').select('*').eq('collection', collection).eq('id', String(id)).maybeSingle()
  if (error) throw error
  return row(data)
}

async function insert(collection, data = {}, idOrOptions = {}, maybeOptions = {}) {
  let options = idOrOptions
  if (typeof idOrOptions === 'string' || typeof idOrOptions === 'number') {
    data = { ...data, id: String(idOrOptions) }
    options = maybeOptions
  }
  const id = String(data.id || uid())
  const now = new Date().toISOString()
  const payload = { ...data, id, createdAt: data.createdAt || now }
  const { data: saved, error } = await supabase.from('app_records')
    .insert({ id, collection, data: payload, visibility: options.visibility || 'shared', owner_id: options.ownerId || data.ownerId || data.userId || null })
    .select().single()
  if (error) throw error
  return row(saved)
}

async function update(collection, id, patch = {}) {
  const current = await get(collection, id)
  if (!current) return null
  const payload = { ...current, ...patch, id: String(id) }
  const { data, error } = await supabase.from('app_records')
    .update({ data: payload, updated_at: new Date().toISOString() })
    .eq('collection', collection).eq('id', String(id)).select().single()
  if (error) throw error
  return row(data)
}

async function upsert(collection, data = {}, idOrOptions = {}, maybeOptions = {}) {
  let options = idOrOptions
  if (typeof idOrOptions === 'string' || typeof idOrOptions === 'number') {
    data = { ...data, id: String(idOrOptions) }
    options = maybeOptions
  }
  if (data.id && await get(collection, data.id)) return update(collection, data.id, data)
  return insert(collection, data, options)
}

async function remove(collection, id) {
  const { error } = await supabase.from('app_records').delete().eq('collection', collection).eq('id', String(id))
  if (error) throw error
  return true
}

async function count(collection, filters = {}) {
  const rows = await select(collection, filters, { limit: 10000 })
  return rows.length
}
async function sum(collection, field, filters = {}) {
  const rows = await select(collection, filters, { limit: 10000 })
  return rows.reduce((a, r) => a + (Number(r[field]) || 0), 0)
}
async function avg(collection, field, filters = {}) {
  const rows = await select(collection, filters, { limit: 10000 })
  return rows.length ? rows.reduce((a, r) => a + (Number(r[field]) || 0), 0) / rows.length : 0
}
async function groupBy(collection, field, options = {}) {
  const rows = await select(collection, options.filters || {}, { limit: 10000 })
  const map = {}
  for (const r of rows) {
    const k = r[field] ?? 'null'
    map[k] = map[k] || { key: k, [field]: k, count: 0, sum: 0 }
    map[k].count++
    if (options.field) map[k].sum += Number(r[options.field]) || 0
  }
  return Object.values(map)
}
async function search(collection, query, options = {}) {
  const rows = await select(collection, options.filters || {}, { limit: 1000 })
  const q = String(query || '').toLowerCase()
  return rows.filter(r => JSON.stringify(r).toLowerCase().includes(q))
}
async function increment(collection, id, field, amount = 1) {
  const current = await get(collection, id)
  if (!current) return null
  return update(collection, id, { [field]: (Number(current[field]) || 0) + amount })
}
async function batch(ops = []) {
  const out = []
  for (const op of ops) {
    const fn = base[op.action] || base[op.type] || base[op.method]
    out.push(fn ? await fn(op.collection, ...(op.args || [op.id, op.data].filter(x => x !== undefined))) : null)
  }
  return out
}
function subscribe(collection, callback) {
  let last = ''
  const tick = async () => {
    try {
      const rows = await select(collection, {}, { limit: 1000 })
      const sig = JSON.stringify(rows)
      if (sig !== last) { last = sig; callback(rows) }
    } catch (e) { console.warn('[db] subscribe', e) }
  }
  tick()
  const timer = setInterval(tick, 4000)
  return () => clearInterval(timer)
}

const base = {
  select, selectShared: select, selectAll: select, selectAllShared: select,
  get, getShared: get,
  insert, insertShared: insert, create: insert, createShared: insert, add: insert,
  update, updateShared: update,
  upsert, upsertShared: upsert,
  delete: remove, deleteShared: remove, remove, removeShared: remove,
  count, countShared: count, sum, sumShared: sum, avg, avgShared: avg,
  groupBy, groupByShared: groupBy, search, searchShared: search,
  increment, incrementShared: increment, batch, subscribe, subscribeShared: subscribe,
  history: async () => [],
}

export const db = new Proxy(base, {
  get(target, prop) {
    if (prop in target) return target[prop]
    return async (...args) => { console.warn('[db] unknown method', prop, args); return [] }
  }
})
export default db
