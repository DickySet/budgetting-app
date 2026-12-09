import type { Transaksi } from '../types'

/**
 * Perintah antar-komponen yang tidak saling kenal, mis. form transaksi minta App membuka "Bagi gaji"
 * setelah gaji dicatat. App yang mendengarkan dan merender sheet-nya.
 */
const bus = new EventTarget()
const BAGI_GAJI = 'bagi-gaji'

/** Buka "Bagi gaji"; `gaji` = transaksi gaji yang baru saja dicatat (opsional). */
export const bukaBagiGaji = (gaji?: Transaksi) => bus.dispatchEvent(new CustomEvent(BAGI_GAJI, { detail: gaji }))

export function dengarBukaBagiGaji(fn: (gaji?: Transaksi) => void) {
  const h = (e: Event) => fn((e as CustomEvent<Transaksi | undefined>).detail)
  bus.addEventListener(BAGI_GAJI, h)
  return () => bus.removeEventListener(BAGI_GAJI, h)
}
