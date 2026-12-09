import { useState } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import { useStore } from '../store'
import { namaBulan, rp, tglPendek, today } from '../format'
import { cn } from '../lib/cn'
import { gajiPada, bacaGaji } from '../lib/gaji'
import type { Transaksi } from '../types'
import {
  bacaPola, daftarTujuan, gajiBelumDibagi, opsBagiGaji, periodeDari, posAwal, samaPos, sesuaikanProporsional,
  sudahDibagi, type Pos
} from '../lib/bagiGaji'
import { Icon } from './Icon'
import { Button, IconButton, NominalInput, Sheet, berhasil } from './ui'

/**
 * Catat gaji satu periode (gabungan berdua, satu angka) langsung ke kantong-kantong. Harus habis terbagi.
 * Gaji cair di akhir bulan untuk bulan depan, jadi periodenya dihitung dari tanggal cair (25 Nov → gaji Desember).
 * Angka kantong terisi dari pembagian terakhir, tinggal disesuaikan.
 * `gaji` = transaksi gaji utuh yang baru dicatat di satu rekening; bila ada, dipecah ke kantong.
 * Render di dalam <AnimatePresence>.
 */
export function BagiGaji({ gaji: gajiTx, onClose }: { gaji?: Transaksi; onClose: () => void }) {
  const { db, commit } = useStore()

  // keadaan awal dibekukan saat sheet dibuka, supaya tidak berubah ketika data tersinkron di belakang
  const [awal] = useState(() => {
    const sudah = gajiTx ?? gajiBelumDibagi(db)
    const pola = bacaPola(db)
    const tanggal = sudah?.tanggal ?? today()
    const ym = periodeDari(tanggal)
    const p = posAwal(db, ym)
    return { sudah, pola, tanggal, ym, ...p, gaji: sudah?.nominal || pola?.gaji || gajiPada(bacaGaji(db), ym) || 0 }
  })
  const [gaji, setGaji] = useState(awal.gaji)
  const [pos, setPos] = useState<Pos[]>(awal.pos)
  const { ym, tanggal } = awal

  const semua = daftarTujuan(db)
  const info = (p: Pos) => semua.find(t => samaPos(t, p))
  const lalu = (p: Pos) => awal.pos.find(x => samaPos(x, p))?.nominal ?? 0
  const belumDipilih = semua.filter(t => !pos.some(p => samaPos(p, t)))

  const dibagi = pos.reduce((s, p) => s + p.nominal, 0)
  const sisa = gaji - dibagi
  const jumlahPos = pos.filter(p => p.nominal > 0).length
  const pernahDibagi = sudahDibagi(db, ym)
  const gajiBeda = awal.gajiLalu > 0 && gaji > 0 && gaji !== awal.gajiLalu && pos.some(p => p.nominal > 0)
  const pas = gaji > 0 && sisa === 0 && jumlahPos > 0

  const ubah = (i: number, nominal: number) => setPos(list => list.map((p, j) => (j === i ? { ...p, nominal } : p)))
  const tambah = (t: { akun_id: string; kantong_id: string }) =>
    setPos(list => [...list, { akun_id: t.akun_id, kantong_id: t.kantong_id, nominal: Math.max(0, gaji - list.reduce((s, p) => s + p.nominal, 0)) }])

  const simpan = () => {
    if (!pas) return
    commit(opsBagiGaji({ ym, tanggal, gaji, gajiTxId: awal.sudah?.id, pos }))
    berhasil(`Gaji ${namaBulan(ym)} ${rp(gaji)} disimpan ke ${jumlahPos} kantong`)
    onClose()
  }

  return (
    <Sheet title={`Gaji ${namaBulan(ym)}`} onClose={onClose}>
      {pernahDibagi && (
        <p className="mb-3 rounded-2xl bg-down/10 px-3.5 py-2.5 text-[14px] text-down">
          Gaji {namaBulan(ym)} sudah pernah dicatat. Menyimpan lagi akan menambah pemasukan baru.
        </p>
      )}

      {/* 1. satu angka: total gaji berdua */}
      <NominalInput
        big
        label="Total gaji berdua"
        value={gaji}
        onChange={setGaji}
        hint={
          awal.sudah
            ? `Gaji yang dicatat ${tglPendek(awal.sudah.tanggal)} di ${db.Akun.find(a => a.id === awal.sudah!.akun_id)?.nama ?? 'rekening'} akan dipecah ke kantong di bawah.`
            : `Dicatat ${tglPendek(tanggal)} sebagai gaji ${namaBulan(ym)}.`
        }
      />

      {/* 2. kantong tujuan */}
      <div className="mt-1 mb-2.5 flex items-end justify-between gap-3">
        <div>
          <h3 className="font-display text-[17px] font-semibold tracking-tight">Disimpan ke</h3>
          <p className="text-[13px] text-ink-2">
            {awal.sumber === 'pola' ? `Angka dari ${namaBulan(awal.pola!.bulan)}. Ubah bila perlu.`
              : awal.sumber === 'riwayat' ? 'Angka dari gaji periode lalu. Ubah bila perlu.'
                : 'Pilih kantongnya, gaji harus habis terbagi.'}
          </p>
        </div>
        {gajiBeda && (
          <Button size="sm" variant="soft" onClick={() => setPos(sesuaikanProporsional(pos, awal.gajiLalu, gaji))}>
            Sesuaikan ke gaji baru
          </Button>
        )}
      </div>

      <ul className="flex flex-col">
        <AnimatePresence initial={false}>
          {pos.map((p, i) => {
            const t = info(p)
            return (
              <motion.li
                key={`${p.akun_id}|${p.kantong_id}`}
                layout="position"
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: 'auto' }}
                exit={{ opacity: 0, height: 0 }}
                className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-2 overflow-hidden"
              >
                <NominalInput
                  label={<>{t?.nama ?? '?'}{t?.akun && <span className="font-normal text-ink-2"> · {t.akun}</span>}</>}
                  value={p.nominal}
                  onChange={n => ubah(i, n)}
                  hint={
                    sisa > 0 ? (
                      <button type="button" className="font-medium text-brand" onClick={() => ubah(i, p.nominal + sisa)}>
                        + Isi sisa {rp(sisa)}
                      </button>
                    ) : lalu(p) ? `bulan lalu ${rp(lalu(p))}` : undefined
                  }
                  className="mb-2.5"
                />
                <IconButton icon="x" label={`Lepas ${t?.nama ?? ''}`} soft className="mt-6.5 size-10" onClick={() => setPos(pos.filter((_, j) => j !== i))} />
              </motion.li>
            )
          })}
        </AnimatePresence>
      </ul>

      {belumDipilih.length > 0 && (
        <div className="mb-4">
          {pos.length > 0 && <p className="mb-1.5 text-[13px] text-ink-2">Tambah kantong</p>}
          <div className="flex flex-wrap gap-1.5">
            {belumDipilih.map(t => (
              <button
                key={`${t.akun_id}|${t.kantong_id}`}
                type="button"
                onClick={() => tambah(t)}
                className="inline-flex items-center gap-1.5 rounded-full border border-rule bg-surface px-3 py-1.5 text-[14px] font-medium transition-colors hover:border-brand"
              >
                <Icon name="plus" size={14} />
                {t.nama}
                {t.akun && <span className="font-normal text-ink-2">· {t.akun}</span>}
              </button>
            ))}
          </div>
        </div>
      )}
      {semua.length === 0 && (
        <p className="mb-4 rounded-2xl bg-zone px-3.5 py-3 text-[14px] text-ink-2">Belum ada kantong atau rekening. Buat dulu di menu Atur.</p>
      )}

      {/* 3. ringkasan: harus pas */}
      <div className="sticky bottom-0 -mx-5 border-t border-rule bg-bg px-5 pt-3 pb-1">
        <div className="mb-1.5 flex h-2 overflow-hidden rounded-full bg-zone">
          <motion.span
            className={cn('h-full rounded-full', sisa < 0 ? 'bg-down' : pas ? 'bg-up' : 'bg-series-1')}
            animate={{ width: `${gaji > 0 ? Math.min(100, (dibagi / gaji) * 100) : 0}%` }}
            transition={{ type: 'spring', stiffness: 300, damping: 32 }}
          />
        </div>
        <div className="mb-3 flex items-center justify-between gap-3 text-[13px]">
          <span className="text-ink-2">Terbagi <b className="amt font-display text-ink">{rp(dibagi)}</b> dari {rp(gaji)}</span>
          {pas ? (
            <span className="inline-flex items-center gap-1 font-medium text-up"><Icon name="check" size={14} stroke={3} />Pas, habis terbagi</span>
          ) : sisa < 0 ? (
            <span className="font-medium text-down">Lebih <b className="amt font-display">{rp(-sisa)}</b></span>
          ) : (
            <span className="text-ink-2">Belum terbagi <b className="amt font-display text-ink">{rp(sisa)}</b></span>
          )}
        </div>
        <Button variant="primary" grow className="w-full" disabled={!pas} onClick={simpan}>
          {gaji <= 0 ? 'Isi total gaji dulu' : jumlahPos === 0 ? 'Pilih kantong' : pas ? `Simpan ke ${jumlahPos} kantong` : sisa > 0 ? `Bagi sisa ${rp(sisa)} dulu` : `Kurangi ${rp(-sisa)} dulu`}
        </Button>
      </div>
    </Sheet>
  )
}
