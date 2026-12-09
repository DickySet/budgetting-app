import { today } from '../format'

/** Rentang tanggal inklusif, format YYYY-MM-DD. */
export interface Rentang {
  dari: string
  sampai: string
}

export type PresetId = 'bulan-ini' | 'bulan-lalu' | '3-bulan' | '6-bulan' | 'tahun-ini' | '12-bulan'

/** Pilihan filter yang disimpan: preset (dihitung ulang tiap hari) atau tanggal bebas. */
export type FilterPeriode = { preset: PresetId } | { preset: 'custom'; dari: string; sampai: string }

const pad = (n: number) => String(n).padStart(2, '0')
export const iso = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
export const keDate = (s: string) => {
  const [y, m, d] = s.split('-').map(Number)
  return new Date(y, m - 1, d)
}
export const tambahHari = (s: string, n: number) => {
  const d = keDate(s)
  d.setDate(d.getDate() + n)
  return iso(d)
}
export const selisihHari = (a: string, b: string) => Math.round((keDate(b).getTime() - keDate(a).getTime()) / 864e5)

/** Awal bulan, `geser` bulan dari tanggal `s`. */
const awalBulan = (s: string, geser = 0) => {
  const d = keDate(s)
  return iso(new Date(d.getFullYear(), d.getMonth() + geser, 1))
}
/** Akhir bulan, `geser` bulan dari tanggal `s`. */
const akhirBulan = (s: string, geser = 0) => {
  const d = keDate(s)
  return iso(new Date(d.getFullYear(), d.getMonth() + geser + 1, 0))
}

export const PRESET: { id: PresetId; label: string; rentang: (t: string) => Rentang }[] = [
  { id: 'bulan-ini', label: 'Bulan ini', rentang: t => ({ dari: awalBulan(t), sampai: akhirBulan(t) }) },
  { id: 'bulan-lalu', label: 'Bulan lalu', rentang: t => ({ dari: awalBulan(t, -1), sampai: akhirBulan(t, -1) }) },
  { id: '3-bulan', label: '3 bulan terakhir', rentang: t => ({ dari: awalBulan(t, -2), sampai: akhirBulan(t) }) },
  { id: '6-bulan', label: '6 bulan terakhir', rentang: t => ({ dari: awalBulan(t, -5), sampai: akhirBulan(t) }) },
  { id: 'tahun-ini', label: 'Tahun ini', rentang: t => ({ dari: `${t.slice(0, 4)}-01-01`, sampai: `${t.slice(0, 4)}-12-31` }) },
  { id: '12-bulan', label: '12 bulan terakhir', rentang: t => ({ dari: awalBulan(t, -11), sampai: akhirBulan(t) }) }
]

export function rentangDari(f: FilterPeriode, t = today()): Rentang {
  if (f.preset === 'custom') return f.dari <= f.sampai ? { dari: f.dari, sampai: f.sampai } : { dari: f.sampai, sampai: f.dari }
  return (PRESET.find(p => p.id === f.preset) ?? PRESET[0]).rentang(t)
}

const BLN = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des']
const tgl = (s: string, tahun = true) => {
  const d = keDate(s)
  return `${d.getDate()} ${BLN[d.getMonth()]}${tahun ? ` ${d.getFullYear()}` : ''}`
}

/** "1 – 31 Des 2026", "1 Okt – 31 Des 2026", "1 Des 2025 – 30 Nov 2026". */
export function labelRentang({ dari, sampai }: Rentang) {
  if (dari === sampai) return tgl(dari)
  const samaTahun = dari.slice(0, 4) === sampai.slice(0, 4)
  if (samaTahun && dari.slice(0, 7) === sampai.slice(0, 7)) return `${keDate(dari).getDate()} – ${tgl(sampai)}`
  return `${tgl(dari, !samaTahun)} – ${tgl(sampai)}`
}

const bulanUtuh = (r: Rentang) => r.dari.endsWith('-01') && r.sampai === akhirBulan(r.sampai)

/** Tanggal yang sama `n` bulan dari `s`, dipotong ke akhir bulan (31 Mar − 1 bulan = 28/29 Feb). */
const geserBulanTgl = (s: string, n: number) => {
  const d = keDate(s)
  const akhir = new Date(d.getFullYear(), d.getMonth() + n + 1, 0).getDate()
  return iso(new Date(d.getFullYear(), d.getMonth() + n, Math.min(d.getDate(), akhir)))
}

/**
 * Periode pembanding yang adil:
 * - rentang bulan utuh → bulan-bulan yang sama sebelumnya (Des → Nov, Q4 → Q3);
 *   bila masih berjalan, sampai tanggal yang sama (1–9 Des → 1–9 Nov);
 * - rentang bebas → jumlah hari yang sama tepat sebelumnya.
 */
export function periodeSebelumnya(r: Rentang, t = today()): Rentang {
  if (bulanUtuh(r)) {
    const nBulan = (Number(r.sampai.slice(0, 4)) - Number(r.dari.slice(0, 4))) * 12 + Number(r.sampai.slice(5, 7)) - Number(r.dari.slice(5, 7)) + 1
    const dari = awalBulan(r.dari, -nBulan)
    const sampai = r.sampai > t ? geserBulanTgl(t, -nBulan) : akhirBulan(r.dari, -1)
    return { dari, sampai }
  }
  const efektif = r.sampai > t ? t : r.sampai
  const n = selisihHari(r.dari, efektif)
  const sampai = tambahHari(r.dari, -1)
  return { dari: tambahHari(sampai, -n), sampai }
}

export interface Ember {
  key: string
  label: string
  dari: string
  sampai: string
}

/** Potong rentang jadi ember untuk grafik: harian (≤45 hari), mingguan (≤120 hari), atau bulanan. */
export function emberWaktu(r: Rentang): Ember[] {
  const n = selisihHari(r.dari, r.sampai) + 1
  const out: Ember[] = []
  if (n <= 45) {
    for (let d = r.dari; d <= r.sampai; d = tambahHari(d, 1)) out.push({ key: d, label: String(keDate(d).getDate()), dari: d, sampai: d })
  } else if (n <= 120) {
    for (let d = r.dari; d <= r.sampai; d = tambahHari(d, 7)) {
      const akhir = tambahHari(d, 6)
      out.push({ key: d, label: tgl(d, false), dari: d, sampai: akhir < r.sampai ? akhir : r.sampai })
    }
  } else {
    for (let d = awalBulan(r.dari); d <= r.sampai; d = awalBulan(d, 1)) {
      const m = keDate(d).getMonth()
      out.push({
        key: d.slice(0, 7),
        label: m === 0 ? `${BLN[0]} ${d.slice(2, 4)}` : BLN[m],
        dari: d < r.dari ? r.dari : d,
        sampai: akhirBulan(d) < r.sampai ? akhirBulan(d) : r.sampai
      })
    }
  }
  return out
}

export const namaGranularitas = (e: Ember[]) => (e.length && e[0].dari === e[0].sampai ? 'harian' : e.length && e[0].key.length === 7 ? 'bulanan' : 'mingguan')

/** "9 Des" */
export const tglSingkat = (s: string) => tgl(s, false)
