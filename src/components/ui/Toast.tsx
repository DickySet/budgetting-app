import { useEffect, useState } from 'react'
import { createPortal } from 'react-dom'
import { AnimatePresence, motion } from 'motion/react'
import { spring } from '../../lib/motion'
import { Icon } from '../Icon'

/** `ok` = proses berhasil (centang hijau), `galat` = gagal (silang merah), `info` = pesan biasa. */
export type JenisToast = 'ok' | 'galat' | 'info'
interface Pesan { id: number; teks: string; jenis: JenisToast }

// disimpan di modul supaya pesan tetap tampil walau Toaster dipasang ulang (mis. layar login → aplikasi)
let sekarang: Pesan | null = null
let show: ((p: Pesan | null) => void) | null = null
let timer: ReturnType<typeof setTimeout> | undefined
let urut = 0

/** Tampilkan pesan singkat di atas tab bar (HP) atau di bawah tengah (laptop). */
export function toast(teks: string, jenis: JenisToast = 'info', ms = jenis === 'galat' ? 4000 : 2600) {
  sekarang = { id: ++urut, teks, jenis }
  show?.(sekarang)
  clearTimeout(timer)
  timer = setTimeout(() => {
    sekarang = null
    show?.(null)
  }, ms)
}

/** Proses berhasil: centang hijau. */
export const berhasil = (teks: string) => toast(teks, 'ok')
/** Proses gagal: silang merah, tampil sedikit lebih lama. */
export const gagal = (teks: string) => toast(teks, 'galat')

let armedAt = 0
/** Konfirmasi tanpa dialog browser: aksi baru jalan bila ditekan dua kali dalam 3 detik. */
export function confirmTwice(msg = 'Tekan Hapus sekali lagi untuk konfirmasi') {
  const now = Date.now()
  if (now - armedAt < 3000) {
    armedAt = 0
    return true
  }
  armedAt = now
  toast(msg)
  return false
}

const IKON = {
  ok: { name: 'check', warna: '#7fd39c' },
  galat: { name: 'x', warna: '#ff9ea6' },
  info: null
} as const

/** Pasang sekali di akar aplikasi. */
export function Toaster() {
  const [p, setP] = useState<Pesan | null>(sekarang)
  useEffect(() => {
    show = setP
    setP(sekarang)
    return () => {
      show = null
    }
  }, [])
  const ikon = p && IKON[p.jenis]
  return createPortal(
    <div className="pointer-events-none fixed inset-x-0 bottom-[calc(96px+env(safe-area-inset-bottom))] z-50 flex justify-center px-4 lg:bottom-8" aria-live="polite">
      <AnimatePresence>
        {p && (
          <motion.div
            key={p.id}
            role={p.jenis === 'galat' ? 'alert' : 'status'}
            initial={{ opacity: 0, y: 16, scale: 0.94 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 8, scale: 0.98 }}
            transition={spring}
            className="flex max-w-[min(92vw,440px)] items-center gap-2.5 rounded-full bg-ink py-2.5 pr-4.5 pl-3 text-[15px] text-bg shadow-[0_12px_32px_-12px_rgb(0_0_0/0.45)]"
          >
            {ikon && (
              <span className="grid size-6 shrink-0 place-items-center rounded-full" style={{ background: ikon.warna, color: '#1b130e' }}>
                <Icon name={ikon.name} size={14} stroke={3} />
              </span>
            )}
            <span className="leading-snug">{p.teks}</span>
          </motion.div>
        )}
      </AnimatePresence>
    </div>,
    document.body
  )
}
