import { useState } from 'react'
import { motion } from 'motion/react'
import { useStore } from '../store'
import { namaBulan, rp, tglPendek, today } from '../format'
import { cn } from '../lib/cn'
import { gajiPada, bacaGaji } from '../lib/gaji'
import type { Transaksi } from '../types'
import {
  bacaPola, daftarTujuan, gajiBelumDibagi, opsBagiGaji, periodeDari, posAwal, samaPos, sesuaikanProporsional,
  sudahDibagi, type Pos
} from '../lib/bagiGaji'
import { AkunSelect } from './pickers'
import { Button, Field, IconButton, Input, NominalInput, Select, Sheet, berhasil } from './ui'

/**
 * Bagi gaji satu periode ke pos-pos (kantong/rekening) sekaligus. Gaji cair di akhir bulan untuk bulan depan,
 * jadi periodenya dihitung dari tanggal cair (25 Nov → gaji Desember).
 * Angka terisi dari pembagian terakhir (atau transfer setelah gajian lalu), tinggal disesuaikan lalu satu tombol.
 * `gaji` = transaksi gaji yang baru dicatat; tanpa itu, dicari gaji yang belum dibagi, atau gaji dicatat di sini.
 * Render di dalam <AnimatePresence>.
 */
export function BagiGaji({ gaji: gajiTx, onClose }: { gaji?: Transaksi; onClose: () => void }) {
  const { db, commit } = useStore()

  // keadaan awal dibekukan saat sheet dibuka, supaya tidak berubah ketika data tersinkron di belakang
  const [awal] = useState(() => {
    const sudah = gajiTx ?? gajiBelumDibagi(db)
    const pola = bacaPola(db)
    const tgl = sudah?.tanggal ?? today()
    const ym = periodeDari(tgl)
    const akun = sudah?.akun_id || pola?.akun_id || localStorage.getItem('kk_last_akun') || db.Akun.find(a => a.aktif)?.id || ''
    const p = posAwal(db, akun, ym)
    return { sudah, pola, akun, tgl, ...p, gaji: sudah?.nominal || pola?.gaji || gajiPada(bacaGaji(db), ym) || 0 }
  })
  const [akunGaji, setAkunGaji] = useState(awal.akun)
  const [gaji, setGaji] = useState(awal.gaji)
  const [tanggal, setTanggal] = useState(awal.tgl)
  const [pos, setPos] = useState<Pos[]>(awal.pos)
  const ym = periodeDari(tanggal || today()) // periode gaji ikut tanggal cair

  const namaAkun = (id: string) => db.Akun.find(a => a.id === id)?.nama ?? '?'
  const labelPos = (p: Pos) => (p.kantong_id ? `${db.Kantong.find(k => k.id === p.kantong_id)?.nama ?? '?'} · ${namaAkun(p.akun_id)}` : namaAkun(p.akun_id))
  const lalu = (p: Pos) => awal.pos.find(x => samaPos(x, p))?.nominal ?? 0

  const tujuan = daftarTujuan(db, akunGaji).filter(t => !pos.some(p => samaPos(p, t)))
  const keDiriSendiri = pos.some(p => p.akun_id === akunGaji && !p.kantong_id && p.nominal > 0)
  const dibagi = pos.reduce((s, p) => s + p.nominal, 0)
  const sisa = gaji - dibagi
  const jumlahPos = pos.filter(p => p.nominal > 0).length
  const pernahDibagi = sudahDibagi(db, ym)
  const gajiBeda = awal.gajiLalu > 0 && gaji > 0 && gaji !== awal.gajiLalu

  const salah =
    !akunGaji ? 'Pilih rekening tempat gaji masuk'
      : gaji <= 0 ? 'Isi nominal gaji'
        : jumlahPos === 0 ? 'Isi minimal satu pos'
          : keDiriSendiri ? `Pos "${namaAkun(akunGaji)}" sama dengan rekening gaji`
            : sisa < 0 ? `Pembagian melebihi gaji ${rp(-sisa)}`
              : ''

  const ubah = (i: number, nominal: number) => setPos(list => list.map((p, j) => (j === i ? { ...p, nominal } : p)))

  const bagikan = () => {
    if (salah) return
    commit(opsBagiGaji({ ym, tanggal, akunGaji, gaji, gajiTxId: awal.sudah?.id, pos }))
    berhasil(`Gaji ${namaBulan(ym)} dibagi ke ${jumlahPos} pos`)
    onClose()
  }

  return (
    <Sheet title={`Bagi gaji ${namaBulan(ym)}`} onClose={onClose}>
      {pernahDibagi && (
        <p className="mb-3 rounded-2xl bg-down/10 px-3.5 py-2.5 text-[14px] text-down">
          Gaji {namaBulan(ym)} sudah pernah dibagi. Membagi lagi akan menambah transfer baru.
        </p>
      )}

      {/* 1. gaji masuk */}
      {awal.sudah ? (
        <div className="mb-4 rounded-2xl bg-zone px-3.5 py-3 text-[14px]">
          Gaji {namaBulan(ym)} <b className="amt font-display text-[16px]">{rp(awal.sudah.nominal)}</b> sudah dicatat {tglPendek(awal.sudah.tanggal)} di {namaAkun(awal.sudah.akun_id)}. Tinggal dibagi.
        </div>
      ) : (
        <>
          <NominalInput big label="Gaji masuk" value={gaji} onChange={setGaji} autoFocus={!gaji} />
          <div className="grid grid-cols-2 gap-2.5">
            <AkunSelect label="Masuk ke" value={akunGaji} onChange={setAkunGaji} />
            <Field label="Tanggal cair" hint={`Gaji ${namaBulan(ym)}`}>
              <Input type="date" value={tanggal} onChange={e => setTanggal(e.target.value)} />
            </Field>
          </div>
        </>
      )}

      {/* 2. pos */}
      <div className="mt-1 mb-2 flex items-end justify-between gap-3">
        <div>
          <h3 className="font-display text-[17px] font-semibold tracking-tight">Dibagi ke</h3>
          <p className="text-[13px] text-ink-2">
            {awal.sumber === 'pola' ? `Angka dari pembagian ${namaBulan(awal.pola!.bulan)}.`
              : awal.sumber === 'riwayat' ? 'Angka dari transfer setelah gajian sebelumnya.'
                : 'Isi sekali, bulan depan terisi otomatis.'}
          </p>
        </div>
        {gajiBeda && (
          <Button size="sm" variant="soft" onClick={() => setPos(sesuaikanProporsional(pos, awal.gajiLalu, gaji))}>
            Sesuaikan ke gaji baru
          </Button>
        )}
      </div>

      <ul className="flex flex-col">
        {pos.map((p, i) => (
          <motion.li key={`${p.akun_id}|${p.kantong_id}`} layout="position" className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-2">
            <NominalInput
              label={labelPos(p)}
              value={p.nominal}
              onChange={n => ubah(i, n)}
              hint={lalu(p) ? `bulan lalu ${rp(lalu(p))}` : undefined}
              className="mb-2.5"
            />
            <IconButton icon="x" label={`Hapus ${labelPos(p)}`} soft className="mt-6.5 size-10" onClick={() => setPos(pos.filter((_, j) => j !== i))} />
          </motion.li>
        ))}
      </ul>

      {tujuan.length > 0 && (
        <Select
          value=""
          aria-label="Tambah pos"
          className="mb-4 h-11 text-[15px] text-ink-2"
          onChange={e => {
            const t = tujuan[Number(e.target.value)]
            if (t) setPos([...pos, { akun_id: t.akun_id, kantong_id: t.kantong_id, nominal: 0 }])
          }}
        >
          <option value="">+ Tambah pos</option>
          {tujuan.map((t, i) => <option key={`${t.akun_id}|${t.kantong_id}`} value={i}>{t.label}</option>)}
        </Select>
      )}

      {/* 3. ringkasan */}
      <div className="sticky bottom-0 -mx-5 border-t border-rule bg-bg px-5 pt-3 pb-1">
        <div className="mb-1.5 flex h-2 gap-0.5 overflow-hidden rounded-full bg-zone">
          <motion.span
            className={cn('h-full rounded-full', sisa < 0 ? 'bg-down' : 'bg-series-1')}
            animate={{ width: `${gaji > 0 ? Math.min(100, (dibagi / gaji) * 100) : 0}%` }}
            transition={{ type: 'spring', stiffness: 300, damping: 32 }}
          />
        </div>
        <div className="mb-3 flex justify-between text-[13px]">
          <span className="text-ink-2">Dibagi <b className="amt font-display text-ink">{rp(dibagi)}</b> ke {jumlahPos} pos</span>
          <span className={cn(sisa < 0 ? 'text-down' : 'text-ink-2')}>
            Sisa di {namaAkun(akunGaji)} <b className="amt font-display">{rp(sisa)}</b>
          </span>
        </div>
        {salah && gaji > 0 && <p className="mb-2 text-[14px] text-down">{salah}</p>}
        <Button variant="primary" grow className="w-full" disabled={!!salah} onClick={bagikan}>
          {awal.sudah ? `Bagikan ke ${jumlahPos} pos` : `Catat gaji & bagikan ke ${jumlahPos} pos`}
        </Button>
      </div>
    </Sheet>
  )
}
