import { useEffect, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { motion, useDragControls } from 'motion/react'
import { useScrollLock } from '../../hooks/useScrollLock'
import { useIsDesktop } from '../../hooks/useMediaQuery'
import { cn } from '../../lib/cn'
import { IconButton } from './Button'

const sheetSpring = { type: 'spring', stiffness: 380, damping: 38, mass: 0.9 } as const

/** HP: lembar naik dari bawah. Laptop: dialog di tengah yang membesar sedikit. */
const GERAK = {
  hp: { initial: { y: '100%' }, animate: { y: 0 }, exit: { y: '100%' } },
  laptop: { initial: { opacity: 0, scale: 0.96, y: 16 }, animate: { opacity: 1, scale: 1, y: 0 }, exit: { opacity: 0, scale: 0.97, y: 8 } }
}

/**
 * Lembar dari bawah. Render di dalam <AnimatePresence> supaya animasi keluar jalan:
 *   <AnimatePresence>{open && <Sheet key="x" …/>}</AnimatePresence>
 * Bisa ditutup dengan tombol X, Escape, ketuk latar, atau (di HP) tarik pegangannya ke bawah.
 */
export function Sheet({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  const drag = useDragControls()
  const laptop = useIsDesktop()
  useScrollLock()

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [onClose])

  return createPortal(
    <div className="fixed inset-0 z-40 flex items-end justify-center lg:items-center lg:p-6">
      <motion.div
        className="absolute inset-0 bg-[rgb(20_12_6/0.5)]"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        transition={{ duration: 0.2 }}
        onClick={onClose}
      />
      <motion.div
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className="relative flex max-h-[92dvh] w-full max-w-app flex-col rounded-t-sheet bg-bg lg:max-w-lg lg:rounded-sheet lg:shadow-[0_24px_64px_rgb(20_12_6/0.3)]"
        {...(laptop ? GERAK.laptop : GERAK.hp)}
        transition={sheetSpring}
        drag={laptop ? false : 'y'}
        dragControls={drag}
        dragListener={false}
        dragConstraints={{ top: 0, bottom: 0 }}
        dragElastic={{ top: 0, bottom: 0.7 }}
        onDragEnd={(_, info) => (info.offset.y > 110 || info.velocity.y > 600) && onClose()}
      >
        <div className={cn('pt-2', !laptop && 'cursor-grab touch-none')} onPointerDown={e => !laptop && drag.start(e)}>
          <div className="mx-auto h-1.5 w-10 rounded-full bg-rule-strong lg:hidden" />
          <div className="flex items-center justify-between gap-3 py-1.5 pr-3 pl-5">
            <h2 className="truncate font-display text-[21px] font-semibold tracking-tight">{title}</h2>
            <IconButton icon="x" label="Tutup" soft className="size-9" onPointerDown={e => e.stopPropagation()} onClick={onClose} />
          </div>
        </div>
        <div className="overflow-y-auto overscroll-contain px-5 pt-2 pb-[calc(20px+env(safe-area-inset-bottom))]">{children}</div>
      </motion.div>
    </div>,
    document.body
  )
}
