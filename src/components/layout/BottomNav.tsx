import { Fragment } from 'react'
import { motion } from 'motion/react'
import { cn } from '../../lib/cn'
import { spring } from '../../lib/motion'
import { Icon, type IconName } from '../Icon'

import { TABS, type Tab } from './navigation'

export type { Tab }

/** Tab bar bawah dengan indikator yang meluncur dan tombol + di tengah. */
export function BottomNav({ tab, onTab, onAdd }: { tab: Tab; onTab: (t: Tab) => void; onAdd: () => void }) {
  return (
    <nav className="fixed bottom-0 left-1/2 z-30 flex w-full max-w-app -translate-x-1/2 border-t border-rule bg-bg/85 pb-[env(safe-area-inset-bottom)] backdrop-blur-xl">
      {TABS.map((t, i) => (
        <Fragment key={t.id}>
          {i === 2 && (
            <motion.button
              type="button"
              aria-label="Catat transaksi"
              onClick={onAdd}
              whileTap={{ scale: 0.86, rotate: 90 }}
              transition={spring}
              className="mx-1 -mt-7 grid size-15 shrink-0 place-items-center self-start rounded-full border-[5px] border-bg bg-brand-grad text-on-brand"
            >
              <Icon name="plus" size={24} stroke={2.4} />
            </motion.button>
          )}
          <NavItem active={tab === t.id} label={t.label} icon={t.icon} onClick={() => onTab(t.id)} />
        </Fragment>
      ))}
    </nav>
  )
}

function NavItem({ active, label, icon, onClick }: { active: boolean; label: string; icon: IconName; onClick: () => void }) {
  return (
    <motion.button
      type="button"
      onClick={onClick}
      aria-current={active ? 'page' : undefined}
      whileTap={{ scale: 0.9 }}
      transition={spring}
      className={cn('relative flex h-17 flex-1 flex-col items-center justify-center gap-0.5 text-xs font-medium transition-colors', active ? 'text-ink' : 'text-ink-2')}
    >
      {active && <motion.span layoutId="nav-pill" transition={spring} className="absolute top-2 h-8 w-15 rounded-full bg-zone" />}
      <span className="relative grid h-8 place-items-center">
        <Icon name={icon} size={20} stroke={active ? 2.2 : 1.7} />
      </span>
      <span className="relative">{label}</span>
    </motion.button>
  )
}
