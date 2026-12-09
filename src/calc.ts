import { Aset, DB, Harga, MutasiAset, SATUAN } from './types'
import { today } from './format'

const byDate = <T extends { tanggal: string; dibuat?: string }>(a: T, b: T) =>
  a.tanggal.localeCompare(b.tanggal) || (a.dibuat || '').localeCompare(b.dibuat || '')

// ---------------------------------------------------------------- saldo kas

export interface Saldo {
  akun: Map<string, number>
  kantong: Map<string, number>
}

export function hitungSaldo(db: DB, sampai?: string): Saldo {
  const akun = new Map<string, number>()
  const kantong = new Map<string, number>()
  const add = (m: Map<string, number>, id: string, v: number) => id && m.set(id, (m.get(id) || 0) + v)

  db.Akun.forEach(a => akun.set(a.id, a.saldo_awal || 0))
  db.Kantong.forEach(k => kantong.set(k.id, k.saldo_awal || 0))

  for (const t of db.Transaksi) {
    if (sampai && t.tanggal > sampai) continue
    const n = t.nominal || 0
    if (t.tipe === 'masuk') {
      add(akun, t.akun_id, n)
      add(kantong, t.kantong_id, n)
    } else if (t.tipe === 'keluar') {
      add(akun, t.akun_id, -n)
      add(kantong, t.kantong_id, -n)
    } else {
      add(akun, t.akun_id, -n)
      add(kantong, t.kantong_id, -n)
      add(akun, t.ke_akun_id, n)
      add(kantong, t.ke_kantong_id, n)
    }
  }
  // beli aset mengurangi kas, jual menambah kas
  for (const m of db.MutasiAset) {
    if (sampai && m.tanggal > sampai) continue
    const n = (m.tipe === 'beli' ? -1 : 1) * (m.nominal || 0)
    add(akun, m.akun_id, n)
    add(kantong, m.kantong_id, n)
  }
  return { akun, kantong }
}

// ---------------------------------------------------------------- investasi

export interface Posisi {
  aset: Aset
  jumlah: number // lot / gram / unit yang dipegang
  modal: number // modal tersisa (metode harga rata-rata)
  realisasi: number // untung/rugi yang sudah terealisasi dari penjualan
  harga: number // harga per lembar/gram/unit yang dipakai
  hargaTanggal: string
  hargaJenis: 'auto' | 'manual' | 'estimasi' | 'harga beli' | 'kosong'
  nilai: number
  untung: number
  untungPct: number
}

function hargaTerakhir(harga: Harga[], asetId: string, sampai: string) {
  let best: Harga | null = null
  for (const h of harga) {
    if (h.aset_id !== asetId || h.tanggal > sampai) continue
    if (!best || h.tanggal > best.tanggal) best = h
  }
  return best
}

/**
 * Harga untuk menilai kepemilikan awal yang dicatat tanpa harga beli (nominal 0):
 * harga pertama sejak tanggal dicatat (sampai `sampai`), atau harga terakhir sebelumnya.
 */
function hargaModal(harga: Harga[], asetId: string, tanggal: string, sampai: string) {
  let sesudah: Harga | null = null
  for (const h of harga) {
    if (h.aset_id !== asetId || h.tanggal < tanggal || h.tanggal > sampai) continue
    if (!sesudah || h.tanggal < sesudah.tanggal) sesudah = h
  }
  return (sesudah ?? hargaTerakhir(harga, asetId, tanggal))?.harga ?? 0
}

function hariAntara(a: string, b: string) {
  return (Date.parse(b) - Date.parse(a)) / 86400000
}

export function hitungPosisi(db: DB, aset: Aset, sampai = today()): Posisi {
  const pengali = SATUAN[aset.jenis]?.pengali || 1
  let jumlah = 0
  let modal = 0
  let realisasi = 0
  let hargaBeliTerakhir: { harga: number; tanggal: string } | null = null

  const mutasi = db.MutasiAset.filter(m => m.aset_id === aset.id && m.tanggal <= sampai).sort(byDate)
  for (const m of mutasi) {
    if (m.tipe === 'beli') {
      // tanpa harga beli (kepemilikan awal): modal = nilai pasar saat mulai dicatat
      const nominal = m.nominal > 0 ? m.nominal : m.jumlah * pengali * hargaModal(db.Harga, aset.id, m.tanggal, sampai)
      jumlah += m.jumlah
      modal += nominal
      if (m.jumlah > 0 && nominal > 0) hargaBeliTerakhir = { harga: nominal / (m.jumlah * pengali), tanggal: m.tanggal }
    } else {
      const avg = jumlah > 0 ? modal / jumlah : 0
      const keluar = Math.min(m.jumlah, jumlah)
      realisasi += m.nominal - avg * keluar
      modal -= avg * keluar
      jumlah -= keluar
    }
  }
  if (Math.abs(jumlah) < 1e-9) {
    jumlah = 0
    modal = 0
  }

  const h = hargaTerakhir(db.Harga, aset.id, sampai)
  let harga = 0
  let hargaTanggal = ''
  let hargaJenis: Posisi['hargaJenis'] = 'kosong'
  if (h) {
    harga = h.harga
    hargaTanggal = h.tanggal
    hargaJenis = h.sumber === 'auto' ? 'auto' : 'manual'
    // reksadana dsb: tumbuhkan harga terakhir sesuai perkiraan return tahunan
    if (aset.return_tahunan && h.tanggal < sampai && aset.sumber_harga === 'manual') {
      harga = h.harga * Math.pow(1 + aset.return_tahunan / 100, hariAntara(h.tanggal, sampai) / 365)
      hargaJenis = 'estimasi'
    }
  } else if (hargaBeliTerakhir) {
    harga = hargaBeliTerakhir.harga
    hargaTanggal = hargaBeliTerakhir.tanggal
    hargaJenis = 'harga beli'
    if (aset.return_tahunan && hargaBeliTerakhir.tanggal < sampai) {
      harga *= Math.pow(1 + aset.return_tahunan / 100, hariAntara(hargaBeliTerakhir.tanggal, sampai) / 365)
      hargaJenis = 'estimasi'
    }
  }

  const nilai = jumlah * pengali * harga
  const untung = nilai - modal
  return {
    aset, jumlah, modal, realisasi, harga, hargaTanggal, hargaJenis, nilai, untung,
    untungPct: modal > 0 ? (untung / modal) * 100 : 0
  }
}

export function semuaPosisi(db: DB, sampai = today()) {
  return db.Aset.filter(a => a.aktif)
    .sort((a, b) => a.urutan - b.urutan || a.nama.localeCompare(b.nama))
    .map(a => hitungPosisi(db, a, sampai))
}

export interface TitikNilai {
  tanggal: string
  nilai: number
  modal: number
}

/** Riwayat nilai investasi: dihitung ulang di setiap tanggal ada harga baru atau ada mutasi. */
export function riwayatNilai(db: DB, asetIds: string[]): TitikNilai[] {
  const ids = new Set(asetIds)
  const tanggal = new Set<string>()
  db.Harga.forEach(h => ids.has(h.aset_id) && tanggal.add(h.tanggal))
  db.MutasiAset.forEach(m => {
    if (!ids.has(m.aset_id)) return
    tanggal.add(m.tanggal)
    // titik sehari sebelumnya: supaya beli/jual tampil sebagai lonjakan, bukan kenaikan miring
    const d = new Date(m.tanggal + 'T00:00:00')
    d.setDate(d.getDate() - 1)
    tanggal.add(`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`)
  })
  const t = today()
  if (tanggal.size) tanggal.add(t)
  const aset = db.Aset.filter(a => ids.has(a.id))
  return [...tanggal]
    .filter(d => d <= t)
    .sort()
    .map(d => {
      let nilai = 0
      let modal = 0
      for (const a of aset) {
        const p = hitungPosisi(db, a, d)
        nilai += p.nilai
        modal += p.modal
      }
      return { tanggal: d, nilai, modal }
    })
    .filter((p, i, arr) => p.nilai > 0 || p.modal > 0 || (i > 0 && arr[i - 1].nilai > 0))
}

// ---------------------------------------------------------------- ringkasan

export interface Ringkasan {
  kas: number
  investasi: number
  total: number
}

/** Total kas semua rekening + nilai semua investasi. */
export function ringkasan(db: DB, saldo: Saldo, posisi: Posisi[]): Ringkasan {
  const kas = db.Akun.reduce((s, a) => s + (saldo.akun.get(a.id) || 0), 0)
  const investasi = posisi.reduce((s, p) => s + p.nilai, 0)
  return { kas, investasi, total: kas + investasi }
}

export function mutasiUrut(list: MutasiAset[]) {
  return [...list].sort(byDate).reverse()
}

/** Proyeksi sederhana: nilai sekarang ditumbuhkan dengan return tahunan r% selama n bulan, plus setoran rutin. */
export function proyeksi(nilai: number, returnTahunan: number, bulan: number, setoranBulanan = 0) {
  const r = Math.pow(1 + returnTahunan / 100, 1 / 12) - 1
  let v = nilai
  for (let i = 0; i < bulan; i++) v = v * (1 + r) + setoranBulanan
  return v
}

/** CAGR dari riwayat: return tahunan yang tersirat dari modal → nilai sekarang (perkiraan kasar). */
export function returnTahunanTersirat(posisi: Posisi[], db: DB) {
  const modal = posisi.reduce((s, p) => s + p.modal, 0)
  const nilai = posisi.reduce((s, p) => s + p.nilai, 0)
  const ids = new Set(posisi.map(p => p.aset.id))
  const tglPertama = db.MutasiAset.filter(m => ids.has(m.aset_id)).map(m => m.tanggal).sort()[0]
  if (!modal || !tglPertama) return null
  const tahun = hariAntara(tglPertama, today()) / 365
  if (tahun < 0.25) return null
  return (Math.pow(nilai / modal, 1 / tahun) - 1) * 100
}

// ---------------------------------------------------------------- kekayaan bersih per bulan

export interface TitikKekayaan {
  tanggal: string
  kas: number
  investasi: number
  total: number
}

const iso = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`

/**
 * Kekayaan bersih (kas + nilai investasi) di akhir tiap bulan, maksimal `bulan` bulan ke belakang,
 * dimulai dari bulan pertama yang punya catatan. Titik terakhir = `sampai` (default hari ini).
 */
export function riwayatKekayaan(db: DB, bulan = 12, sampai = today()): TitikKekayaan[] {
  const t = sampai
  const pertama = [...db.Transaksi.map(x => x.tanggal), ...db.MutasiAset.map(x => x.tanggal)].filter(Boolean).sort()[0] || t
  const [y, m] = t.split('-').map(Number)
  const tanggal: string[] = []
  for (let k = bulan - 1; k >= 1; k--) {
    const akhir = iso(new Date(y, m - k, 0)) // hari terakhir bulan ke-k ke belakang
    if (akhir >= pertama.slice(0, 7) + '-01') tanggal.push(akhir)
  }
  tanggal.push(t)
  return tanggal.map(d => {
    const s = hitungSaldo(db, d)
    const kas = db.Akun.reduce((sum, a) => sum + (s.akun.get(a.id) || 0), 0)
    const investasi = db.Aset.reduce((sum, a) => sum + hitungPosisi(db, a, d).nilai, 0)
    return { tanggal: d, kas, investasi, total: kas + investasi }
  })
}
