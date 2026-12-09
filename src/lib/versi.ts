import { useSyncExternalStore } from 'react'
import { registerSW } from 'virtual:pwa-register'

/** Build yang sedang berjalan di perangkat ini. */
export const VERSI = __VERSI__

let adaBaru = false
let reg: ServiceWorkerRegistration | undefined
const pendengar = new Set<() => void>()
const kabari = () => pendengar.forEach(f => f())

const cekDiam = () => {
  if (document.visibilityState === 'visible' && navigator.onLine) reg?.update().catch(() => {})
}

/**
 * Pasang service worker. Versi baru di server tidak langsung dipakai: muncul tombol "Perbarui".
 * Server dicek tiap menit selama aplikasi terbuka, dan setiap kali aplikasi dibuka lagi.
 */
export function pasangSW() {
  registerSW({
    immediate: true,
    onNeedRefresh() {
      adaBaru = true
      kabari()
    },
    onRegisteredSW(_url, r) {
      reg = r
      if (!r) return
      setInterval(cekDiam, 60_000)
      document.addEventListener('visibilitychange', cekDiam)
    }
  })
}

/** Cek ke server sekarang. `null` = tidak bisa dicek (mode dev / browser tanpa service worker). */
export async function cekPembaruan(): Promise<boolean | null> {
  if (!reg) return null
  await reg.update()
  const baru = reg.installing
  if (baru) {
    // tunggu versi baru selesai diunduh
    await new Promise<void>(res => {
      const f = () => (baru.state === 'installed' || baru.state === 'redundant') && (baru.removeEventListener('statechange', f), res())
      baru.addEventListener('statechange', f)
      f()
    })
  }
  if (reg.waiting) adaBaru = true
  kabari()
  return adaBaru
}

/**
 * Pakai versi baru: aktifkan service worker yang menunggu, lalu SELALU muat ulang halaman.
 * Tidak memakai updateSW() bawaan plugin: itu hanya memuat ulang bila versi baru diaktifkan dari halaman ini sendiri,
 * jadi tombolnya diam bila versi baru sudah aktif lewat tab/ikon lain. Data yang belum terkirim aman di HP.
 */
export async function perbarui() {
  let selesai = false
  const muatUlang = () => {
    if (selesai) return
    selesai = true
    location.reload()
  }
  const r = reg ?? (await navigator.serviceWorker?.getRegistration().catch(() => undefined))
  const menunggu = r?.waiting
  if (!menunggu) return muatUlang() // sudah aktif (mis. dari tab lain): cukup muat ulang
  navigator.serviceWorker.addEventListener('controllerchange', muatUlang)
  menunggu.addEventListener('statechange', () => menunggu.state === 'activated' && muatUlang())
  menunggu.postMessage({ type: 'SKIP_WAITING' })
  setTimeout(muatUlang, 4000) // jaga-jaga bila browser tidak mengirim event
}

export function useAdaVersiBaru() {
  return useSyncExternalStore(
    f => (pendengar.add(f), () => pendengar.delete(f)),
    () => adaBaru
  )
}
