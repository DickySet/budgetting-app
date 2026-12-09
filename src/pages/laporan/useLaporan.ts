import { useMemo } from 'react'
import { useStore } from '../../store'
import { hitungPosisi, hitungSaldo, ringkasan, semuaPosisi, type Posisi, type TitikKekayaan } from '../../calc'
import { geserBulan, namaBulan, persenUbah, today } from '../../format'
import { bacaGaji, gajiPada } from '../../lib/gaji'
import { emberWaktu, periodeSebelumnya, tambahHari, type Ember, type Rentang } from '../../lib/periode'
import type { Akun, DB, Transaksi } from '../../types'

export interface ArusBulan {
  bulan: string // YYYY-MM
  label: string // "Des", "Jan 26"
  nama: string // "Desember 2026"
  masuk: number
  keluar: number
  /** gaji acuan yang berlaku bulan itu (0 = belum diatur) */
  gaji: number
  /** bulan ini termasuk periode filter */
  dalamPeriode: boolean
}

export interface BarisKategori {
  kategori: string
  ini: number
  lalu: number
  porsi: number // 0..1 dari total pengeluaran periode ini
}

export interface BarisRekening {
  akun: Akun
  saldo: number
  awal: number
}

export type Nada = 'baik' | 'buruk' | 'netral'
export interface Poin {
  nada: Nada
  teks: string
}

export interface Pembanding {
  ini: number
  lalu: number
}

export interface Laporan {
  rentang: Rentang
  pembanding: Rentang
  /** tanggal posisi yang dilaporkan: akhir rentang, atau hari ini bila rentang masih berjalan */
  per: string
  berjalan: boolean
  /** kekayaan di akhir periode vs di awal periode */
  kekayaan: Pembanding & { kas: number; investasi: number; modal: number }
  masuk: Pembanding
  keluar: Pembanding
  sisa: Pembanding
  rasioTabungan: number | null
  /** total gaji acuan untuk bulan-bulan dalam periode */
  gajiPeriode: number
  /** per bulan, minimal 6 bulan sampai akhir periode */
  arus: ArusBulan[]
  /** ember untuk grafik tren (harian/mingguan/bulanan) */
  ember: Ember[]
  riwayat: TitikKekayaan[]
  kategori: BarisKategori[]
  rekening: BarisRekening[]
  investasi: Posisi[]
  terbesar: Transaksi[]
  poin: Poin[]
}

export const KATEGORI_KOSONG = 'Tanpa kategori'

const diRentang = (s: string, r: Rentang) => s >= r.dari && s <= r.sampai
const jumlah = (tx: Transaksi[], tipe: Transaksi['tipe']) => tx.filter(t => t.tipe === tipe).reduce((s, t) => s + t.nominal, 0)

function perKategori(tx: Transaksi[]) {
  const m = new Map<string, number>()
  for (const t of tx) if (t.tipe === 'keluar') m.set(t.kategori || KATEGORI_KOSONG, (m.get(t.kategori || KATEGORI_KOSONG) || 0) + t.nominal)
  return m
}

function kekayaanPada(db: DB, tanggal: string) {
  const s = hitungSaldo(db, tanggal)
  return ringkasan(db, s, semuaPosisi(db, tanggal))
}

/** Semua angka untuk laporan pada rentang tanggal, dibanding periode sebelumnya. */
export function useLaporan(rentang: Rentang): Laporan {
  const { db } = useStore()

  return useMemo(() => {
    const t = today()
    const per = rentang.sampai > t ? t : rentang.sampai
    const awal = tambahHari(rentang.dari, -1) // posisi tepat sebelum periode dimulai
    const pembanding = periodeSebelumnya(rentang, t)

    const saldo = hitungSaldo(db, per)
    const saldoAwal = hitungSaldo(db, awal)
    const posisi = semuaPosisi(db, per)
    const r = ringkasan(db, saldo, posisi)
    const rAwal = ringkasan(db, saldoAwal, semuaPosisi(db, awal))

    const txIni = db.Transaksi.filter(x => diRentang(x.tanggal, { dari: rentang.dari, sampai: per }))
    const txLalu = db.Transaksi.filter(x => diRentang(x.tanggal, pembanding))
    const masuk = { ini: jumlah(txIni, 'masuk'), lalu: jumlah(txLalu, 'masuk') }
    const keluar = { ini: jumlah(txIni, 'keluar'), lalu: jumlah(txLalu, 'keluar') }

    const katIni = perKategori(txIni)
    const katLalu = perKategori(txLalu)
    const kategori = [...new Set([...katIni.keys(), ...katLalu.keys()])]
      .map(k => ({ kategori: k, ini: katIni.get(k) || 0, lalu: katLalu.get(k) || 0, porsi: keluar.ini ? (katIni.get(k) || 0) / keluar.ini : 0 }))
      .sort((a, b) => b.ini - a.ini || b.lalu - a.lalu)

    // grafik hanya sampai hari ini; ember masa depan tidak ditampilkan
    const ember = emberWaktu({ dari: rentang.dari, sampai: per })
    const gaji = bacaGaji(db)
    const arus = arusBulanan(db, rentang.dari.slice(0, 7), per.slice(0, 7), gaji)
    const gajiPeriode = arus.filter(a => a.dalamPeriode).reduce((s, a) => s + a.gaji, 0)
    const riwayat = [awal, ...ember.map(e => e.sampai)].map(tanggal => {
      const k = tanggal === per ? r : kekayaanPada(db, tanggal)
      return { tanggal, kas: k.kas, investasi: k.investasi, total: k.total }
    })

    const rekening = db.Akun
      .map(akun => ({ akun, saldo: saldo.akun.get(akun.id) || 0, awal: saldoAwal.akun.get(akun.id) || 0 }))
      .filter(x => x.akun.aktif || x.saldo !== 0)
      .sort((a, b) => a.akun.urutan - b.akun.urutan)

    const investasi = db.Aset
      .filter(a => a.aktif)
      .map(a => hitungPosisi(db, a, per))
      .filter(p => p.jumlah > 0 || p.nilai !== 0)

    const l: Laporan = {
      rentang,
      pembanding,
      per,
      berjalan: rentang.sampai > t,
      kekayaan: { ini: r.total, lalu: rAwal.total, kas: r.kas, investasi: r.investasi, modal: investasi.reduce((s, p) => s + p.modal, 0) },
      masuk,
      keluar,
      sisa: { ini: masuk.ini - keluar.ini, lalu: masuk.lalu - keluar.lalu },
      rasioTabungan: masuk.ini > 0 ? (masuk.ini - keluar.ini) / masuk.ini : null,
      gajiPeriode,
      arus,
      ember,
      riwayat,
      kategori,
      rekening,
      investasi,
      terbesar: txIni.filter(x => x.tipe === 'keluar').sort((a, b) => b.nominal - a.nominal).slice(0, 5),
      poin: []
    }
    l.poin = poinEvaluasi(l)
    return l
  }, [db, rentang])
}

const BLN = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des']

/**
 * Pemasukan & pengeluaran per bulan dari `awal` sampai `akhir` (YYYY-MM), diperpanjang ke belakang
 * sampai minimal 6 bulan supaya selalu ada konteks. Transfer & beli/jual investasi tidak dihitung.
 */
export function arusBulanan(db: DB, awal: string, akhir: string, gaji = bacaGaji(db), minimal = 6): ArusBulan[] {
  let mulai = awal
  while (mulai > geserBulan(akhir, -(minimal - 1))) mulai = geserBulan(mulai, -1)
  const out: ArusBulan[] = []
  for (let ym = mulai; ym <= akhir; ym = geserBulan(ym, 1)) {
    const tx = db.Transaksi.filter(x => x.tanggal.startsWith(ym))
    const m = Number(ym.slice(5, 7))
    out.push({
      bulan: ym,
      label: m === 1 ? `Jan ${ym.slice(2, 4)}` : BLN[m - 1],
      nama: namaBulan(ym),
      masuk: jumlah(tx, 'masuk'),
      keluar: jumlah(tx, 'keluar'),
      gaji: gajiPada(gaji, ym),
      dalamPeriode: ym >= awal
    })
  }
  return out
}

const fmt = (n: number) => 'Rp ' + Math.round(Math.abs(n)).toLocaleString('id-ID')
const fmtPct = (n: number) => `${Math.abs(n).toLocaleString('id-ID', { maximumFractionDigits: 1 })}%`

/** Kalimat ringkas yang bisa langsung dibahas berdua. Hanya fakta dari data, tanpa saran. */
export function poinEvaluasi(l: Laporan): Poin[] {
  const poin: Poin[] = []

  const dK = l.kekayaan.ini - l.kekayaan.lalu
  const pK = persenUbah(l.kekayaan.ini, l.kekayaan.lalu)
  if (l.kekayaan.lalu || l.kekayaan.ini) {
    poin.push({
      nada: dK > 0 ? 'baik' : dK < 0 ? 'buruk' : 'netral',
      teks: dK === 0
        ? 'Kekayaan bersih tidak berubah selama periode ini.'
        : `Kekayaan bersih ${dK > 0 ? 'naik' : 'turun'} ${fmt(dK)}${pK !== null ? ` (${fmtPct(pK)})` : ''} selama periode ini.`
    })
  }

  if (l.masuk.ini > 0) {
    poin.push(l.sisa.ini >= 0
      ? { nada: 'baik', teks: `Tersisa ${fmt(l.sisa.ini)} atau ${fmtPct((l.rasioTabungan || 0) * 100)} dari pemasukan.` }
      : { nada: 'buruk', teks: `Pengeluaran melebihi pemasukan sebesar ${fmt(l.sisa.ini)}.` })
  } else if (l.keluar.ini > 0) {
    poin.push({ nada: 'netral', teks: `Belum ada pemasukan tercatat; pengeluaran ${fmt(l.keluar.ini)}.` })
  }

  const pKeluar = persenUbah(l.keluar.ini, l.keluar.lalu)
  if (pKeluar !== null && Math.abs(pKeluar) >= 1) {
    poin.push({
      nada: pKeluar > 0 ? 'buruk' : 'baik',
      teks: `Pengeluaran ${pKeluar > 0 ? 'naik' : 'turun'} ${fmtPct(pKeluar)} dibanding periode sebelumnya.`
    })
  }

  if (l.gajiPeriode > 0 && l.keluar.ini > 0) {
    const p = (l.keluar.ini / l.gajiPeriode) * 100
    poin.push({ nada: p > 100 ? 'buruk' : 'netral', teks: `Pengeluaran setara ${fmtPct(p)} dari gaji acuan (${fmt(l.gajiPeriode)}).` })
  }

  const top = l.kategori[0]
  if (top && top.ini > 0) {
    poin.push({ nada: 'netral', teks: `Pengeluaran terbesar: ${top.kategori}, ${fmt(top.ini)} (${fmtPct(top.porsi * 100)} dari total).` })
  }

  const naik = l.kategori.filter(k => k.lalu > 0).sort((a, b) => (b.ini - b.lalu) - (a.ini - a.lalu))[0]
  if (naik && naik.ini - naik.lalu > 0 && naik !== top) {
    poin.push({ nada: 'buruk', teks: `${naik.kategori} naik paling banyak: +${fmt(naik.ini - naik.lalu)} dari periode sebelumnya.` })
  }

  const untung = l.investasi.reduce((s, p) => s + p.untung, 0)
  if (l.kekayaan.modal > 0) {
    poin.push({
      nada: untung > 0 ? 'baik' : untung < 0 ? 'buruk' : 'netral',
      teks: `Investasi ${untung >= 0 ? 'untung' : 'rugi'} ${fmt(untung)} (${fmtPct((untung / l.kekayaan.modal) * 100)}) belum terealisasi dari modal ${fmt(l.kekayaan.modal)}.`
    })
  }

  return poin
}
