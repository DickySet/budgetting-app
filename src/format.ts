const rupiah = new Intl.NumberFormat('id-ID', { maximumFractionDigits: 0 })
const decimal = new Intl.NumberFormat('id-ID', { maximumFractionDigits: 4 })

export const rp = (n: number) => (n < 0 ? '-Rp ' : 'Rp ') + rupiah.format(Math.abs(Math.round(n)))
export const num = (n: number) => decimal.format(n)
export const signedRp = (n: number) => (n > 0 ? '+' : '') + rp(n)
export const pct = (n: number) => (n > 0 ? '+' : '') + n.toLocaleString('id-ID', { maximumFractionDigits: 2 }) + '%'

/** Rp ringkas untuk sumbu grafik: 1,2 jt / 350 rb / 1,5 M */
export function rpShort(n: number) {
  const a = Math.abs(n)
  const s = n < 0 ? '-' : ''
  if (a >= 1e9) return s + (a / 1e9).toLocaleString('id-ID', { maximumFractionDigits: 1 }) + ' M'
  if (a >= 1e6) return s + (a / 1e6).toLocaleString('id-ID', { maximumFractionDigits: 1 }) + ' jt'
  if (a >= 1e3) return s + (a / 1e3).toLocaleString('id-ID', { maximumFractionDigits: 0 }) + ' rb'
  return s + a.toLocaleString('id-ID')
}

/**
 * Baca input nominal yang luwes: "50000", "50.000", "50rb", "50k", "1,5jt", "1.5 juta", "2m".
 * Mengembalikan NaN kalau tidak terbaca.
 */
export function parseNominal(input: string): number {
  let s = input.trim().toLowerCase().replace(/rp\.?/g, '').replace(/\s+/g, '')
  if (!s) return NaN
  let mult = 1
  const suf = s.match(/(rb|ribu|k|jt|juta|miliar|milyar)$/)
  if (suf) {
    mult = ['rb', 'ribu', 'k'].includes(suf[1]) ? 1e3 : ['jt', 'juta'].includes(suf[1]) ? 1e6 : 1e9
    s = s.slice(0, -suf[1].length)
  }
  if (mult > 1) {
    s = s.replace(',', '.') // 1,5jt -> 1.5
    if ((s.match(/\./g) || []).length > 1) return NaN
  } else {
    // format Indonesia: titik = ribuan, koma = desimal
    s = s.replace(/\./g, '').replace(',', '.')
  }
  const v = Number(s)
  return isFinite(v) ? v * mult : NaN
}

/** Angka desimal (jumlah gram/unit): terima koma atau titik sebagai desimal. */
export function parseDecimal(input: string): number {
  const s = input.trim().replace(/\s+/g, '')
  if (!s) return NaN
  const norm = s.includes(',') ? s.replace(/\./g, '').replace(',', '.') : s
  const v = Number(norm)
  return isFinite(v) ? v : NaN
}

export function today(): string {
  const d = new Date()
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

const BULAN = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des']
const BULAN_PANJANG = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember']
const HARI = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu']

export function tglPendek(iso: string) {
  const [y, m, d] = iso.split('-').map(Number)
  if (!y || !m || !d) return iso
  return `${d} ${BULAN[m - 1]} ${String(y).slice(2)}`
}

export function tglPanjang(iso: string) {
  const [y, m, d] = iso.split('-').map(Number)
  if (!y || !m || !d) return iso
  const day = new Date(y, m - 1, d).getDay()
  return `${HARI[day]}, ${d} ${BULAN_PANJANG[m - 1]} ${y}`
}

export function namaBulan(ym: string) {
  const [y, m] = ym.split('-').map(Number)
  return `${BULAN_PANJANG[m - 1]} ${y}`
}

export function geserBulan(ym: string, delta: number) {
  const [y, m] = ym.split('-').map(Number)
  const d = new Date(y, m - 1 + delta, 1)
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`
}

export function uid() {
  return (crypto.randomUUID?.() ?? `${Date.now()}-${Math.random()}`).replace(/-/g, '').slice(0, 16)
}

/** Rupiah tanpa awalan "Rp" dan tanpa tanda: 1.250.000 */
export const rpDigits = (n: number) => rupiah.format(Math.abs(Math.round(n)))
/** Rp ringkas bertanda: +2,4 jt / −105 rb */
export const rpShortSigned = (n: number) => (n < 0 ? '−' : '+') + rpShort(Math.abs(n))
/** Mutasi bertanda tanpa "Rp": +1.500.000 / −45.000 / 100.000 (bila 0 = pindah di dalam) */
export const mutasi = (nominal: number, arah: number) => (arah > 0 ? '+' : arah < 0 ? '−' : '') + rpDigits(nominal)

const HARI_PENDEK = ['Min', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab']
const isoDate = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`

/** Judul grup tanggal: "Hari ini", "Kemarin", "Sen, 7 Des" (+ tahun bila beda tahun). */
export function labelHari(iso: string) {
  const t = today()
  const [y, m, d] = iso.split('-').map(Number)
  const now = new Date()
  const kemarin = isoDate(new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1))
  if (iso === t) return 'Hari ini'
  if (iso === kemarin) return 'Kemarin'
  return `${HARI_PENDEK[new Date(y, m - 1, d).getDay()]}, ${d} ${BULAN[m - 1]}${String(y) !== t.slice(0, 4) ? ` ${y}` : ''}`
}

/** "8 Des 26 14:05" dari ISO timestamp, atau "belum pernah". */
export function waktuSinkron(iso: string | null) {
  if (!iso) return 'belum pernah'
  const d = new Date(iso)
  const p = (n: number) => String(n).padStart(2, '0')
  return `${tglPendek(isoDate(d))} ${p(d.getHours())}:${p(d.getMinutes())}`
}

/** Akhir bulan sebelumnya dari "YYYY-MM": "2026-11-30". */
export function akhirBulanSebelum(ym: string) {
  const [y, m] = ym.split('-').map(Number)
  return isoDate(new Date(y, m - 1, 0))
}

/** Hari terakhir bulan "YYYY-MM", atau hari ini bila bulan itu sedang berjalan. */
export function akhirBulanAtauHariIni(ym: string) {
  const t = today()
  if (ym === t.slice(0, 7)) return t
  const [y, m] = ym.split('-').map(Number)
  return isoDate(new Date(y, m, 0))
}

/** Persentase perubahan; null bila pembanding 0. */
export const persenUbah = (baru: number, lama: number) => (lama ? ((baru - lama) / Math.abs(lama)) * 100 : null)

/** "Des", atau "Jan 26" untuk Januari supaya pergantian tahun terlihat. */
export function bulanPendek(ym: string) {
  const [y, m] = ym.split('-').map(Number)
  return m === 1 ? `${BULAN[0]} ${String(y).slice(2)}` : BULAN[m - 1]
}
