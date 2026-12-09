import { NAMA_APP } from '../../lib/merek'
import type { ReactNode } from 'react'
import { motion } from 'motion/react'
import { useStore } from '../../store'
import { cn } from '../../lib/cn'
import { spring } from '../../lib/motion'
import { Button, IconButton } from '../ui'
import { SyncBadge } from './AppHeader'
import { TABS, type Tab } from './navigation'

/** Kerangka laptop: bilah menu di atas (logo, tab pil, aksi), isi di bawahnya. */
export function DesktopShell({
  tab, onTab, onAdd, children
}: { tab: Tab; onTab: (t: Tab) => void; onAdd: () => void; children: ReactNode }) {
  const { sembunyi, setSembunyi, tema, setTema } = useStore()
  const gelap = tema === 'gelap' || (tema === 'sistem' && matchMedia('(prefers-color-scheme: dark)').matches)

  return (
    <div className="min-h-dvh bg-bg">
      <header className="sticky top-0 z-30 border-b border-rule bg-bg/80 backdrop-blur-xl print:hidden">
        <div className="mx-auto flex h-[72px] max-w-[1320px] items-center gap-6 px-8">
          <div className="flex items-center gap-2.5">
            <span className="on-brand card-grad grid size-9 place-items-center rounded-xl font-display text-[13px] font-bold">Rp</span>
            <span className="font-display text-[18px] font-semibold tracking-tight">{NAMA_APP}</span>
          </div>

          <nav aria-label="Halaman" className="mx-auto flex gap-1 rounded-full border border-rule bg-surface p-1 shadow-card">
            {TABS.map(t => {
              const aktif = t.id === tab
              return (
                <motion.button
                  key={t.id}
                  type="button"
                  onClick={() => onTab(t.id)}
                  aria-current={aktif ? 'page' : undefined}
                  whileTap={{ scale: 0.95 }}
                  transition={spring}
                  className={cn('relative h-9 rounded-full px-5 text-[14px] font-medium transition-colors duration-200', aktif ? 'text-bg' : 'text-ink-2 hover:text-ink')}
                >
                  {aktif && <motion.span layoutId="top-pill" transition={spring} className="absolute inset-0 rounded-full bg-ink" />}
                  <span className="relative">{t.labelDesktop ?? t.label}</span>
                </motion.button>
              )
            })}
          </nav>

          <div className="flex items-center gap-2">
            <SyncBadge />
            <IconButton icon={sembunyi ? 'eyeOff' : 'eye'} label={sembunyi ? 'Tampilkan angka' : 'Sembunyikan angka'} soft onClick={() => setSembunyi(!sembunyi)} />
            <IconButton icon={gelap ? 'sun' : 'moon'} label={gelap ? 'Mode terang' : 'Mode gelap'} soft onClick={() => setTema(gelap ? 'terang' : 'gelap')} />
            <Button variant="primary" size="md" icon="plus" onClick={onAdd} className="ml-1">Catat</Button>
          </div>
        </div>
      </header>

      {/* semua halaman selebar laporan */}
      <main className="mx-auto w-full max-w-[1320px] px-8 pt-8 pb-16 print:max-w-none print:p-0">{children}</main>
    </div>
  )
}
