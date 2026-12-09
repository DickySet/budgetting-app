// Fungsi Vercel: mengirim Web Push ke HP. Dipanggil oleh Apps Script (yang tidak bisa mengenkripsi Web Push sendiri).
// Tidak menyimpan apa pun: daftar perangkat tetap di Spreadsheet, fungsi ini hanya mengenkripsi & mengirim.
//
// Environment variable di Vercel:
//   VITE_VAPID_PUBLIC_KEY  kunci publik (juga dipakai aplikasi saat build)
//   VAPID_PRIVATE_KEY      kunci privat
//   PUSH_SECRET            rahasia bersama dengan Apps Script (Script Properties > PUSH_SECRET)
//   VAPID_SUBJECT          opsional, default https://<domain aplikasi>
import crypto from 'node:crypto'
import webpush from 'web-push'

/** @param {string} a @param {string} b */
function samaRahasia(a, b) {
  const x = Buffer.from(String(a))
  const y = Buffer.from(String(b))
  return x.length === y.length && crypto.timingSafeEqual(x, y)
}

/**
 * Body: { secret, messages: [{ subscription: { endpoint, keys: { p256dh, auth } }, payload: object }] }
 * Balasan: { sent, gone: string[] }  — `gone` = endpoint yang sudah tidak berlaku, untuk dihapus Apps Script.
 */
export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'POST saja' })
  const { VITE_VAPID_PUBLIC_KEY: pub, VAPID_PRIVATE_KEY: priv, PUSH_SECRET: secret, VAPID_SUBJECT } = process.env
  if (!pub || !priv || !secret) return res.status(500).json({ error: 'Kunci notifikasi belum diatur di server' })

  const body = typeof req.body === 'string' ? JSON.parse(req.body || '{}') : req.body || {}
  if (!samaRahasia(body.secret, secret)) return res.status(401).json({ error: 'Rahasia salah' })

  const messages = Array.isArray(body.messages) ? body.messages.slice(0, 50) : []
  webpush.setVapidDetails(VAPID_SUBJECT || `https://${req.headers.host}`, pub, priv)

  const hasil = await Promise.allSettled(
    messages.map(m => webpush.sendNotification(m.subscription, JSON.stringify(m.payload), { TTL: 60 * 60 * 24, urgency: 'high' }))
  )
  const gone = []
  let sent = 0
  hasil.forEach((h, i) => {
    if (h.status === 'fulfilled') sent++
    else if ([404, 410].includes(h.reason?.statusCode)) gone.push(messages[i].subscription.endpoint)
    else console.error('push gagal', h.reason?.statusCode, h.reason?.body || h.reason?.message)
  })
  return res.status(200).json({ sent, gone })
}
