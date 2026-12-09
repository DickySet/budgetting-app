import { NAMA_APP } from '../../lib/merek'
import { useStore } from '../../store'
import { waktuSinkron } from '../../format'
import { Badge } from '../ui'
import type { IconName } from '../Icon'

/** Kepala aplikasi: nama dan status sinkron. */
export function AppHeader() {
  return (
    <header className="on-brand bg-bg px-4 pt-[calc(10px+env(safe-area-inset-top))] pb-2">
      <div className="flex min-h-9 items-center justify-between gap-3">
        <span className="font-display text-[17px] font-semibold tracking-tight">{NAMA_APP}</span>
        <SyncBadge />
      </div>
    </header>
  )
}

export function SyncBadge() {
  const { status, pending, syncedAt, error, sync } = useStore()
  const icon: IconName = status === 'offline' || status === 'error' ? 'cloudOff' : status === 'syncing' ? 'refresh' : 'check'
  const text =
    status === 'syncing' ? 'Sinkron…'
      : status === 'offline' ? 'Offline'
        : status === 'error' ? 'Gagal sinkron'
          : pending ? `${pending} menunggu` : 'Tersinkron'
  return (
    <span title={`${error ? error + ', ' : ''}sinkron terakhir ${waktuSinkron(syncedAt)}`}>
      <Badge icon={icon} onClick={() => sync()} className={status === 'syncing' ? '[&_svg]:animate-spin' : undefined}>
        {text}
      </Badge>
    </span>
  )
}
