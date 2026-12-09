import { useEffect, useState } from 'react'
import { createPortal } from 'react-dom'
import { AnimatePresence, motion } from 'motion/react'
import { spring } from '../../lib/motion'

let show: ((msg: string | null) => void) | null = null
let timer: ReturnType<typeof setTimeout> | undefined

/** Tampilkan pesan singkat di atas tab bar. */
export function toast(msg: string, ms = 2500) {
  show?.(msg)
  clearTimeout(timer)
  timer = setTimeout(() => show?.(null), ms)
}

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

/** Pasang sekali di akar aplikasi. */
export function Toaster() {
  const [msg, setMsg] = useState<string | null>(null)
  useEffect(() => {
    show = setMsg
    return () => {
      show = null
    }
  }, [])
  return createPortal(
    <div className="pointer-events-none fixed inset-x-0 bottom-[104px] z-50 flex justify-center px-4" aria-live="polite">
      <AnimatePresence>
        {msg && (
          <motion.div
            key={msg}
            initial={{ opacity: 0, y: 16, scale: 0.94 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 8, scale: 0.98 }}
            transition={spring}
            className="rounded-full bg-ink px-4.5 py-2.5 text-[15px] text-bg"
          >
            {msg}
          </motion.div>
        )}
      </AnimatePresence>
    </div>,
    document.body
  )
}
