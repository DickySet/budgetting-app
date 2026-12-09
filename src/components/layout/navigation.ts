import type { IconName } from '../Icon'

export type Tab = 'beranda' | 'transaksi' | 'investasi' | 'atur'

export interface NavTab {
  id: Tab
  label: string
  /** label di laptop, bila berbeda (beranda = laporan bulanan) */
  labelDesktop?: string
  icon: IconName
}

/** Satu daftar tab untuk tab bar HP dan sidebar laptop. */
export const TABS: NavTab[] = [
  { id: 'beranda', label: 'Beranda', labelDesktop: 'Laporan', icon: 'home' },
  { id: 'transaksi', label: 'Transaksi', icon: 'list' },
  { id: 'investasi', label: 'Investasi', icon: 'chart' },
  { id: 'atur', label: 'Atur', icon: 'sliders' }
]
