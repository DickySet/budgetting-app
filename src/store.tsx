import { createContext, ReactNode, useCallback, useContext, useEffect, useRef, useState } from 'react'
import * as api from './api'
import { lepasSaatLogout } from './lib/push'
import { DB, EMPTY_DB, Op, Row, TableName } from './types'

type Status = 'idle' | 'syncing' | 'offline' | 'error'
export type Tema = 'terang' | 'gelap' | 'sistem'
/** Pemilik untuk semua data baru: aplikasi ini satu dompet bersama. */
export const BERSAMA = 'Bersama'


interface Store {
  db: DB
  loggedIn: boolean
  status: Status
  error: string | null
  pending: number
  syncedAt: string | null
  tema: Tema
  setTema: (t: Tema) => void
  sembunyi: boolean
  setSembunyi: (v: boolean) => void
  upsert: <T extends TableName>(table: T, row: Row<T>) => void
  remove: (table: TableName, id: string) => void
  commit: (ops: Op[]) => void
  /** true = berhasil */
  sync: () => Promise<boolean>
  updateHarga: () => Promise<string>
  login: (u: string, p: string) => Promise<void>
  logout: () => void
  /** MASA UJI COBA: hapus semua data di server dan di HP ini, tetap login. */
  resetSemua: () => Promise<number>
}

/** Jeda sinkron otomatis selama app terbuka dan terlihat. */
const SINKRON_BERKALA_MS = 60_000

const Ctx = createContext<Store | null>(null)

export function StoreProvider({ children }: { children: ReactNode }) {
  const [db, setDb] = useState<DB>(() => api.applyOps(api.loadCache(), api.loadOutbox()))
  const [loggedIn, setLoggedIn] = useState(() => !!api.getToken())
  const [status, setStatus] = useState<Status>('idle')
  const [error, setError] = useState<string | null>(null)
  const [pending, setPending] = useState(() => api.loadOutbox().length)
  const [syncedAt, setSyncedAt] = useState(api.getSyncedAt())
  const busy = useRef(false)
  const again = useRef(false)

  const logout = useCallback(() => {
    lepasSaatLogout() // HP yang logout berhenti menerima notifikasi; harus sebelum token dihapus
    api.clearLocal()
    setDb(api.loadCache())
    setPending(0)
    setLoggedIn(false)
  }, [])

  /** `diam`: sinkron latar (berkala) tanpa menampilkan status "menyinkron" dan tanpa mengulang. */
  const sync = useCallback(async (diam = false) => {
    if (!api.getToken()) return false
    if (busy.current) {
      if (!diam) again.current = true
      return true
    }
    busy.current = true
    if (!diam) setStatus('syncing')
    try {
      // 1) kirim antrian perubahan lokal
      let outbox = api.loadOutbox()
      while (outbox.length) {
        const chunk = outbox.slice(0, 40)
        await api.pushOps(chunk)
        outbox = api.loadOutbox().slice(chunk.length) // ambil ulang: bisa bertambah selama menunggu
        api.saveOutbox(outbox)
        setPending(outbox.length)
      }
      // 2) ambil data terbaru, lalu timpa dengan perubahan yang masuk selama proses
      const server = await api.fetchAll()
      // tampilan hanya digambar ulang bila data memang berubah (sinkron berkala tiap menit)
      const berubah = JSON.stringify(server) !== JSON.stringify(api.loadCache())
      api.saveCache(server)
      if (berubah || api.loadOutbox().length) setDb(api.applyOps(server, api.loadOutbox()))
      setSyncedAt(api.getSyncedAt())
      setError(null)
      setStatus('idle')
      return true
    } catch (e) {
      if (e instanceof api.AuthError) {
        api.setToken(null)
        setLoggedIn(false)
        setStatus('idle')
      } else {
        setStatus(navigator.onLine ? 'error' : 'offline')
        setError(e instanceof Error ? e.message : String(e))
      }
      return false
    } finally {
      busy.current = false
      if (again.current) {
        again.current = false
        setTimeout(sync, 0)
      }
    }
  }, [])

  const commit = useCallback(
    (ops: Op[]) => {
      const outbox = [...api.loadOutbox(), ...ops]
      api.saveOutbox(outbox)
      setPending(outbox.length)
      setDb(prev => {
        const next = api.applyOps(prev, ops)
        return next
      })
      // simpan juga ke cache supaya tampilan tetap ada saat offline/ditutup
      api.saveCache(api.applyOps(api.loadCache(), ops))
      void sync()
    },
    [sync]
  )

  const upsert = useCallback(
    <T extends TableName>(table: T, row: Row<T>) =>
      commit([{ op: 'upsert', table, row: row as unknown as { id: string } & Record<string, unknown> }]),
    [commit]
  )
  const remove = useCallback((table: TableName, id: string) => commit([{ op: 'delete', table, id }]), [commit])

  const updateHarga = useCallback(async () => {
    const res = await api.triggerUpdateHarga()
    await sync()
    return res.updated ? `${res.updated} harga diperbarui` : 'Tidak ada harga otomatis yang diperbarui'
  }, [sync])

  const login = useCallback(
    async (u: string, p: string) => {
      await api.login(u, p)
      setLoggedIn(true)
      await sync()
    },
    [sync]
  )

  const resetSemua = useCallback(async () => {
    // perubahan yang belum terkirim ikut dibuang supaya tidak terkirim lagi setelah reset
    api.saveOutbox([])
    setPending(0)
    const { dihapus } = await api.resetData()
    api.saveCache(EMPTY_DB)
    setDb(EMPTY_DB)
    ;['kk_mulai_selesai', 'kk_last_akun'].forEach(k => localStorage.removeItem(k))
    await sync()
    return dihapus
  }, [sync])

  // sinkron saat dibuka, saat kembali ke aplikasi, saat online lagi, dan tiap menit selama app terlihat
  useEffect(() => {
    if (!loggedIn) return
    void sync()
    const onVisible = () => document.visibilityState === 'visible' && void sync()
    const onOnline = () => void sync()
    const berkala = setInterval(() => {
      if (document.visibilityState === 'visible' && navigator.onLine) void sync(true)
    }, SINKRON_BERKALA_MS)
    document.addEventListener('visibilitychange', onVisible)
    window.addEventListener('online', onOnline)
    return () => {
      clearInterval(berkala)
      document.removeEventListener('visibilitychange', onVisible)
      window.removeEventListener('online', onOnline)
    }
  }, [loggedIn, sync])

  const [tema, setTemaRaw] = useState<Tema>(() => (localStorage.getItem('kk_tema') as Tema) || 'terang')
  const setTema = useCallback((t: Tema) => {
    localStorage.setItem('kk_tema', t)
    setTemaRaw(t)
  }, [])
  useEffect(() => {
    const apply = () => {
      const dark = tema === 'gelap' || (tema === 'sistem' && matchMedia('(prefers-color-scheme: dark)').matches)
      document.documentElement.dataset.theme = dark ? 'dark' : 'light'
      document.querySelector('meta[name="theme-color"]')?.setAttribute('content', dark ? '#140c08' : '#24150d')
    }
    apply()
    const mq = matchMedia('(prefers-color-scheme: dark)')
    mq.addEventListener('change', apply)
    return () => mq.removeEventListener('change', apply)
  }, [tema])

  const [sembunyi, setSembunyiRaw] = useState(() => localStorage.getItem('kk_sembunyi') === '1')
  const setSembunyi = useCallback((v: boolean) => {
    localStorage.setItem('kk_sembunyi', v ? '1' : '0')
    setSembunyiRaw(v)
  }, [])
  useEffect(() => {
    document.documentElement.dataset.hide = sembunyi ? '1' : '0'
  }, [sembunyi])

  const value: Store = {
    db, loggedIn, status, error, pending, syncedAt,
    tema, setTema, sembunyi, setSembunyi,
    upsert, remove, commit, sync, updateHarga, login, logout, resetSemua
  }
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>
}

export function useStore() {
  const s = useContext(Ctx)
  if (!s) throw new Error('useStore di luar StoreProvider')
  return s
}
