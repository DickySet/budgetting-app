import * as api from '../api'

/** Preferensi notifikasi untuk HP ini (disimpan lokal & dikirim ke server). */
export interface PrefNotif {
  nama: string
  notif_transaksi: boolean
  notif_peringatan: boolean
}

const KUNCI_PREF = 'kk_notif'
export const PREF_AWAL: PrefNotif = { nama: '', notif_transaksi: true, notif_peringatan: true }
export const VAPID_PUBLIC = import.meta.env.VITE_VAPID_PUBLIC_KEY as string | undefined

export type StatusNotif =
  | 'tidak-didukung' // browser tidak bisa menerima push
  | 'perlu-layar-utama' // iPhone: harus dibuka dari ikon di Layar Utama
  | 'belum-disiapkan' // kunci server belum diisi saat build
  | 'diblokir' // izin ditolak di pengaturan browser
  | 'mati'
  | 'aktif'

const iOS = () => /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)
const standalone = () => matchMedia('(display-mode: standalone)').matches || (navigator as Navigator & { standalone?: boolean }).standalone === true

export function bacaPref(): PrefNotif {
  try {
    return { ...PREF_AWAL, ...JSON.parse(localStorage.getItem(KUNCI_PREF) || '{}') }
  } catch {
    return PREF_AWAL
  }
}
const simpanPref = (p: PrefNotif) => localStorage.setItem(KUNCI_PREF, JSON.stringify(p))

async function langgananSekarang() {
  const reg = await navigator.serviceWorker.getRegistration()
  return reg ? reg.pushManager.getSubscription() : null
}

export async function cekStatus(): Promise<StatusNotif> {
  if (iOS() && !standalone()) return 'perlu-layar-utama'
  if (!('serviceWorker' in navigator) || !('PushManager' in window) || !('Notification' in window)) return 'tidak-didukung'
  if (!VAPID_PUBLIC) return 'belum-disiapkan'
  if (Notification.permission === 'denied') return 'diblokir'
  return Notification.permission === 'granted' && (await langgananSekarang()) ? 'aktif' : 'mati'
}

/** Kunci VAPID base64url → byte untuk pushManager.subscribe. */
function keByte(base64url: string) {
  const b64 = (base64url + '='.repeat((4 - (base64url.length % 4)) % 4)).replace(/-/g, '+').replace(/_/g, '/')
  return Uint8Array.from(atob(b64), c => c.charCodeAt(0))
}

/** Minta izin, berlangganan push, lalu daftarkan HP ini ke server. */
export async function aktifkan(pref: PrefNotif): Promise<StatusNotif> {
  if (!VAPID_PUBLIC) return 'belum-disiapkan'
  const izin = await Notification.requestPermission()
  if (izin !== 'granted') return izin === 'denied' ? 'diblokir' : 'mati'
  const reg = await navigator.serviceWorker.ready
  const sub = (await reg.pushManager.getSubscription()) ?? (await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: keByte(VAPID_PUBLIC) }))
  await kirimLangganan(sub, pref)
  return 'aktif'
}

/** Kirim ulang preferensi (mis. setelah toggle diubah). */
export async function perbaruiPref(pref: PrefNotif) {
  simpanPref(pref)
  const sub = await langgananSekarang()
  if (sub) await kirimLangganan(sub, pref)
}

async function kirimLangganan(sub: PushSubscription, pref: PrefNotif) {
  const j = sub.toJSON()
  if (!j.endpoint || !j.keys?.p256dh || !j.keys?.auth) throw new Error('Browser tidak memberi data langganan notifikasi')
  simpanPref(pref)
  await api.daftarPerangkat({ endpoint: j.endpoint, p256dh: j.keys.p256dh, auth: j.keys.auth, ...pref })
}

export async function matikan() {
  const sub = await langgananSekarang()
  await sub?.unsubscribe()
  await api.hapusPerangkat()
}

/**
 * Untuk logout: permintaan hapus ke server berangkat SEKARANG (token masih ada),
 * lalu langganan di browser dilepas. Gagal pun tidak apa-apa.
 */
export function lepasSaatLogout() {
  api.hapusPerangkat().catch(() => {})
  navigator.serviceWorker?.getRegistration()
    .then(reg => reg?.pushManager.getSubscription())
    .then(sub => sub?.unsubscribe())
    .catch(() => {})
}
