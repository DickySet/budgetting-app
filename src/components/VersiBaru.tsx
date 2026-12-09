import { AnimatePresence, motion } from 'motion/react'
import { spring } from '../lib/motion'
import { perbarui, useAdaVersiBaru } from '../lib/versi'
import { Icon } from './Icon'

/** Pita melayang saat versi baru sudah terunduh: satu tombol untuk memakainya. */
export function PitaVersiBaru() {
  const ada = useAdaVersiBaru()
  return (
    <AnimatePresence>
      {ada && (
        <motion.div
          initial={{ opacity: 0, y: -16 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -16 }}
          transition={spring}
          className="fixed inset-x-0 top-[calc(10px+env(safe-area-inset-top))] z-50 flex justify-center px-4"
        >
          <div className="flex items-center gap-3 rounded-full bg-ink py-1.5 pr-1.5 pl-4 text-[14px] text-bg shadow-[0_12px_32px_-12px_rgb(0_0_0/0.45)]">
            <Icon name="refresh" size={16} />
            <span>Versi baru tersedia</span>
            <button type="button" onClick={perbarui} className="rounded-full bg-bg px-3.5 py-1.5 font-semibold text-ink">
              Perbarui
            </button>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  )
}
