import { useState } from 'react'
import { useStore } from '../../store'
import { SATUAN, type Aset, type JenisAset, type Op } from '../../types'
import { parseDecimal, today, uid } from '../../format'
import { Button, Field, Input, NominalInput, Segmented, Sheet, Switch, berhasil, gagal } from '../../components/ui'
import { JENIS, URUTAN_JENIS } from '../investasi/jenis'
import { HapusAtauNonaktif } from './HapusAtauNonaktif'

const OPSI_JENIS = URUTAN_JENIS.map(j => ({ value: j, label: JENIS[j].label }))
const CONTOH_NAMA: Partial<Record<JenisAset, string>> = { emas: 'mis. Emas Antam', reksadana: 'mis. Sucorinvest Money Market' }
const angka = (s: string) => Number(s.replace(',', '.')) || 0

export function FormAset({ aset, onClose }: { aset: Aset; onClose: () => void }) {
  const { db, commit, sync, updateHarga } = useStore()
  const [a, setA] = useState(aset)
  const baru = !db.Aset.some(x => x.id === aset.id)
  const [jumlahText, setJumlahText] = useState('')
  const [hargaSekarang, setHargaSekarang] = useState(0)
  const sat = SATUAN[a.jenis]
  const jumlah = parseDecimal(jumlahText) || 0
  const set = (p: Partial<Aset>) => setA(prev => ({ ...prev, ...p }))
  const bisaAuto = a.jenis === 'saham' || a.jenis === 'emas' || a.jenis === 'kripto'
  const pakaiKode = a.jenis === 'saham' || a.jenis === 'kripto'
  const dipakai = db.MutasiAset.some(m => m.aset_id === a.id)

  const nama = a.nama.trim() || (pakaiKode ? a.kode.trim().toUpperCase() : '')
  const sumber_harga = bisaAuto ? a.sumber_harga : 'manual'

  const simpan = () => {
    const row: Aset = { ...a, nama, kode: a.kode.trim().toUpperCase(), sumber_harga, faktor: a.faktor || 1 }
    const tgl = today()
    const ops: Op[] = [{ op: 'upsert', table: 'Aset', row: row as unknown as { id: string } & Record<string, unknown> }]
    // aset baru: jumlah yang sudah dimiliki dicatat sebagai kepemilikan awal (tanpa rekening, harga beli dari harga pasar)
    if (baru && jumlah > 0) {
      ops.push({
        op: 'upsert', table: 'MutasiAset',
        row: { id: uid(), tanggal: tgl, aset_id: row.id, tipe: 'beli', jumlah, nominal: 0, akun_id: '', kantong_id: '', catatan: 'Kepemilikan awal', oleh: '', dibuat: new Date().toISOString() }
      })
    }
    if (baru && sumber_harga === 'manual' && hargaSekarang > 0) {
      ops.push({ op: 'upsert', table: 'Harga', row: { id: `${tgl}_${row.id}`, tanggal: tgl, aset_id: row.id, harga: hargaSekarang, sumber: 'manual' } })
    }
    commit(ops)
    onClose()
    berhasil(`Aset ${nama} ${baru ? 'ditambahkan' : 'diperbarui'}${baru && jumlah > 0 ? ` · ${jumlahText} ${sat.label}` : ''}`)
    // harga otomatis untuk aset baru: kirim dulu ke server, lalu minta harga pasarnya
    if (baru && sumber_harga === 'auto') {
      void (async () => {
        if (!(await sync())) return
        berhasil(await updateHarga())
      })().catch(e => gagal(`Harga belum bisa diambil: ${e instanceof Error ? e.message : e}`))
    }
  }

  return (
    <Sheet title={aset.nama || 'Aset baru'} onClose={onClose}>
      <Field label="Jenis" as="div">
        <Segmented
          variant="scroll"
          value={a.jenis}
          options={OPSI_JENIS}
          onChange={jenis => set({ jenis, sumber_harga: jenis === 'reksadana' || jenis === 'lainnya' ? 'manual' : 'auto' })}
        />
      </Field>
      <Field label="Nama">
        <Input value={a.nama} placeholder={pakaiKode && a.kode ? a.kode : CONTOH_NAMA[a.jenis] ?? 'mis. BBCA'} onChange={e => set({ nama: e.target.value })} />
      </Field>
      {pakaiKode && (
        <Field label={a.jenis === 'saham' ? 'Kode saham (IDX)' : 'Kode koin'}>
          <Input value={a.kode} placeholder={a.jenis === 'saham' ? 'BBCA' : 'BTC'} onChange={e => set({ kode: e.target.value.toUpperCase() })} />
        </Field>
      )}
      {bisaAuto && (
        <Field label="Harga" as="div">
          <Segmented
            value={a.sumber_harga}
            options={[{ value: 'auto', label: 'Otomatis harian' }, { value: 'manual', label: 'Input manual' }]}
            onChange={sumber_harga => set({ sumber_harga })}
          />
        </Field>
      )}
      {a.jenis === 'emas' && a.sumber_harga === 'auto' && (
        <Field label="Faktor harga (1 = harga emas dunia)" hint="Dikalibrasi otomatis saat kamu input harga buyback asli di halaman aset.">
          <Input inputMode="decimal" value={String(a.faktor || 1).replace('.', ',')} onChange={e => set({ faktor: angka(e.target.value) || 1 })} />
        </Field>
      )}
      {a.sumber_harga === 'manual' && (
        <Field label="Perkiraan return per tahun (%), opsional" hint="Dipakai untuk mengestimasi nilai harian di antara input harga manual.">
          <Input
            inputMode="decimal"
            value={a.return_tahunan ? String(a.return_tahunan).replace('.', ',') : ''}
            placeholder="mis. 4,5 untuk reksadana pasar uang"
            onChange={e => set({ return_tahunan: angka(e.target.value) })}
          />
        </Field>
      )}
      {baru && (
        <>
          <Field
            label={`Jumlah dimiliki sekarang (${sat.label})`}
            hint={a.jenis === 'saham' ? '1 lot = 100 lembar.' : a.jenis === 'reksadana' ? 'Lihat jumlah unit di aplikasi reksadana (menu portofolio).' : 'Boleh dikosongkan dan diisi nanti lewat Beli.'}
          >
            <Input
              inputMode="decimal"
              value={jumlahText}
              placeholder={a.jenis === 'emas' ? 'mis. 2,5' : a.jenis === 'reksadana' ? 'mis. 1.523,4567' : 'mis. 10'}
              onChange={e => setJumlahText(e.target.value)}
            />
          </Field>
          {sumber_harga === 'manual' && (
            <NominalInput
              label={`Harga per ${sat.hargaPer} sekarang (opsional)`}
              value={hargaSekarang}
              onChange={setHargaSekarang}
              hint={a.jenis === 'reksadana' ? 'NAB terbaru, ada di aplikasi reksadana. Bisa diisi nanti.' : 'Bisa diisi nanti di halaman aset.'}
            />
          )}
        </>
      )}
      <Switch checked={a.aktif} onChange={aktif => set({ aktif })} label="Aktif" />
      <div className="mt-2 flex gap-2">
        <HapusAtauNonaktif table="Aset" id={a.id} dipakai={dipakai} onDone={onClose} />
        <Button variant="primary" grow disabled={!nama || (a.jenis === 'saham' && !a.kode.trim())} onClick={simpan}>Simpan</Button>
      </div>
    </Sheet>
  )
}
