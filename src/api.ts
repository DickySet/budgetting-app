import { DB, EMPTY_DB, Op, TableName } from './types'

const K = {
  api: 'kk_api',
  token: 'kk_token',
  cache: 'kk_cache',
  outbox: 'kk_outbox',
  syncedAt: 'kk_synced_at'
}

export class AuthError extends Error {}

export function getApiUrl(): string {
  return localStorage.getItem(K.api) || import.meta.env.VITE_API_URL || ''
}
export function setApiUrl(url: string) {
  localStorage.setItem(K.api, url.trim())
}
export const getToken = () => localStorage.getItem(K.token)
export const setToken = (t: string | null) => (t ? localStorage.setItem(K.token, t) : localStorage.removeItem(K.token))

async function call<T>(action: string, data?: unknown, token?: string | null): Promise<T> {
  const url = getApiUrl()
  if (!url) throw new Error('Alamat server (URL Apps Script) belum diisi')
  // text/plain supaya tidak ada preflight CORS — Apps Script tidak mendukung OPTIONS.
  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'text/plain;charset=utf-8' },
    body: JSON.stringify({ action, data, token }),
    redirect: 'follow'
  })
  if (!res.ok) throw new Error(`Server error ${res.status}`)
  const body = await res.json()
  if (!body.ok) {
    if (String(body.error).startsWith('AUTH')) throw new AuthError(body.error)
    throw new Error(body.error)
  }
  return body.data as T
}

export async function login(username: string, password: string) {
  const { token } = await call<{ token: string }>('login', { username, password })
  setToken(token)
}

// ---------------------------------------------------------------- cache lokal

export function loadCache(): DB {
  try {
    const raw = localStorage.getItem(K.cache)
    return raw ? { ...EMPTY_DB, ...JSON.parse(raw) } : EMPTY_DB
  } catch {
    return EMPTY_DB
  }
}
export function saveCache(db: DB) {
  localStorage.setItem(K.cache, JSON.stringify(db))
}
export function loadOutbox(): Op[] {
  try {
    return JSON.parse(localStorage.getItem(K.outbox) || '[]')
  } catch {
    return []
  }
}
export function saveOutbox(ops: Op[]) {
  localStorage.setItem(K.outbox, JSON.stringify(ops))
}
export const getSyncedAt = () => localStorage.getItem(K.syncedAt)

export function clearLocal() {
  ;[K.token, K.cache, K.outbox, K.syncedAt].forEach(k => localStorage.removeItem(k))
}

// ---------------------------------------------------------------- normalisasi data dari Sheets

const NUM = ['saldo_awal', 'target', 'nominal', 'jumlah', 'harga', 'faktor', 'return_tahunan', 'urutan']
const STR_KEEP = ['id', 'tanggal', 'akun_id', 'kantong_id', 'ke_akun_id', 'ke_kantong_id', 'aset_id', 'kode', 'nama', 'catatan', 'kategori']

function normalize(db: Record<string, unknown>): DB {
  const out = { ...EMPTY_DB } as unknown as Record<string, unknown[]>
  for (const table of Object.keys(EMPTY_DB) as TableName[]) {
    const rows = (db[table] as Record<string, unknown>[]) || []
    out[table] = rows.map(r => {
      const o: Record<string, unknown> = {}
      for (const [k, v] of Object.entries(r)) {
        if (NUM.includes(k)) o[k] = v === '' || v === null ? 0 : Number(v)
        else if (k === 'aktif') o[k] = !(v === false || v === 'FALSE' || v === 'false')
        else if (STR_KEEP.includes(k)) o[k] = v === null || v === undefined ? '' : String(v)
        else o[k] = v
      }
      return o
    })
  }
  return out as unknown as DB
}

export async function fetchAll(): Promise<DB> {
  const data = await call<Record<string, unknown>>('getAll', undefined, getToken())
  localStorage.setItem(K.syncedAt, new Date().toISOString())
  return normalize(data)
}

export async function pushOps(ops: Op[]) {
  // `perangkat`: HP ini tidak dikirimi notifikasi atas catatannya sendiri
  return call<{ applied: number; notif?: number }>('batch', { ops, perangkat: perangkatId() }, getToken())
}

// ---------------------------------------------------------------- notifikasi

/** Id tetap untuk HP/browser ini (bukan data pribadi; hanya untuk membedakan perangkat). */
export function perangkatId() {
  let id = localStorage.getItem('kk_perangkat')
  if (!id) {
    id = (crypto.randomUUID?.() ?? `${Date.now()}${Math.random()}`).replace(/-/g, '').slice(0, 16)
    localStorage.setItem('kk_perangkat', id)
  }
  return id
}

export interface DataPerangkat {
  endpoint: string
  p256dh: string
  auth: string
  nama: string
  notif_transaksi: boolean
  notif_peringatan: boolean
}

export const daftarPerangkat = (d: DataPerangkat) => call('daftarPerangkat', { id: perangkatId(), ...d }, getToken())
export const hapusPerangkat = () => call('hapusPerangkat', { id: perangkatId() }, getToken())
export const tesNotif = () => call<{ sent: number }>('tesNotif', { id: perangkatId() }, getToken())

/** MASA UJI COBA: kosongkan semua data di server. */
export const resetData = () => call<{ dihapus: number }>('resetData', undefined, getToken())

export async function triggerUpdateHarga() {
  return call<{ tanggal: string; updated: number; log: string[] }>('updateHarga', undefined, getToken())
}

/** Terapkan operasi ke data lokal (dipakai untuk tampilan instan & untuk menimpa ulang antrian setelah sinkron). */
export function applyOps(db: DB, ops: Op[]): DB {
  const next = { ...db } as unknown as Record<TableName, { id: string }[]>
  for (const o of ops) {
    const rows = [...next[o.table]]
    if (o.op === 'upsert') {
      const i = rows.findIndex(r => r.id === o.row.id)
      if (i >= 0) rows[i] = { ...rows[i], ...o.row }
      else rows.push(o.row)
    } else {
      const i = rows.findIndex(r => r.id === o.id)
      if (i >= 0) rows.splice(i, 1)
    }
    next[o.table] = rows
  }
  return next as unknown as DB
}

/** Reksadana dari data NAB harian Pasardana (lewat server). */
export interface Reksadana { id: string; nama: string; nab: number; tanggal: string; kategori: string }
export const cariReksadana = (q: string) => call<Reksadana[]>('cariReksadana', { q }, getToken())
