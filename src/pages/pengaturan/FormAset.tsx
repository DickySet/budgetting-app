import { useState } from 'react'
import { useStore } from '../../store'
import { SATUAN, type Aset, type JenisAset, type MutasiAset, type Op } from '../../types'
import { hitungPosisi } from '../../calc'
import { parseDecimal, today, uid } from '../../format'
import { Button, Field, Input, NominalInput, Segmented, Sheet, Switch, berhasil } from '../../components/ui'
import { JENIS, KARAT, OPSI_BENTUK_EMAS, PATOKAN_EMAS, URUTAN_JENIS, bentukEmas, kodeEmas, type BentukEmas } from '../investasi/jenis'
import { ambilHarga } from '../../lib/hargaOtomatis'
import { HapusAtauNonaktif } from './HapusAtauNonaktif'
import { PilihReksadana } from './PilihReksadana'

const OPSI_JENIS = URUTAN_JENIS.map(j => ({ value: j, label: JENIS[j].label }))
const CONTOH_NAMA: Partial<Record<JenisAset, string>> = { emas: 'mis. Emas Antam', reksadana: 'mis. Sucorinvest Money Market' }
const CONTOH_EMAS: Record<BentukEmas, string> = { lm: 'mis. Emas Antam', tring: 'mis. Tring Pegadaian', perhiasan: 'mis. Kalung, Cincin nikah' }
const OPSI_KARAT = KARAT.map(k => ({ value: String(k), label: `${k}K` }))
const angka = (s: string) => Number(s.replace(',', '.')) || 0

export function FormAset({ aset, onClose }: { aset: Aset; onClose: () => void }) {
  const { db, commit, sync, updateHarga } = useStore()
  const [a, setA] = useState(aset)
  const baru = !db.Aset.some(x => x.id === aset.id)
  // jumlah yang dipegang sekarang (aset lama), untuk diisi awal dan dikoreksi langsung di sini
  const [posisiAwal] = useState(() => (baru ? null : hitungPosisi(db, aset)))
  const jumlahLama = posisiAwal?.jumlah ?? 0
  const [jumlahText, setJumlahText] = useState(() => (jumlahLama ? String(+jumlahLama.toFixed(8)).replace('.', ',') : ''))
  const [hargaSekarang, setHargaSekarang] = useState(0)
  const sat = SATUAN[a.jenis]
  const jumlah = parseDecimal(jumlahText) || 0
  const set = (p: Partial<Aset>) => setA(prev => ({ ...prev, ...p }))
  const emasAwal = bentukEmas(aset)
  const [bentuk, setBentuk] = useState<BentukEmas>(baru ? 'lm' : emasAwal.bentuk)
  const [karat, setKarat] = useState(emasAwal.bentuk === 'perhiasan' ? emasAwal.karat : 24)
  const emas = a.jenis === 'emas'
  const bisaAuto = a.jenis === 'saham' || a.jenis === 'emas' || a.jenis === 'kripto' || a.jenis === 'reksadana'
  const reksadanaAuto = a.jenis === 'reksadana' && a.sumber_harga === 'auto'
  const pakaiKode = a.jenis === 'saham' || a.jenis === 'kripto'
  const dipakai = db.MutasiAset.some(m => m.aset_id === a.id)

  const nama = a.nama.trim() || (pakaiKode ? a.kode.trim().toUpperCase() : '')
  const sumber_harga = bisaAuto ? a.sumber_harga : 'manual'

  /**
   * Koreksi jumlah aset lama tanpa lewat rekening (saldo tidak berubah):
   * - hanya ada satu catatan "kepemilikan awal" → jumlahnya langsung diganti;
   * - selain itu → catatan "Penyesuaian jumlah": tambah dinilai harga pasar, kurang memakai harga rata-rata (tidak dihitung untung/rugi).
   */
  const opsKoreksiJumlah = (tgl: string): Op[] => {
    if (baru || jumlahText.trim() === '' || Math.abs(jumlah - jumlahLama) < 1e-9) return []
    const list = db.MutasiAset.filter(m => m.aset_id === aset.id)
    const satuAwal = list.length === 1 && list[0].tipe === 'beli' && !list[0].akun_id ? list[0] : null
    if (satuAwal) {
      return jumlah > 0
        ? [{ op: 'upsert', table: 'MutasiAset', row: { ...satuAwal, jumlah } as unknown as { id: string } & Record<string, unknown> }]
        : [{ op: 'delete', table: 'MutasiAset', id: satuAwal.id }]
    }
    const selisih = jumlah - jumlahLama
    const rata = jumlahLama > 0 ? (posisiAwal?.modal ?? 0) / jumlahLama : 0
    const m: MutasiAset = {
      id: uid(), tanggal: tgl, aset_id: aset.id, tipe: selisih > 0 ? 'beli' : 'jual', jumlah: Math.abs(selisih),
      nominal: selisih > 0 ? 0 : Math.round(rata * -selisih), akun_id: '', kantong_id: '', catatan: 'Penyesuaian jumlah', oleh: '', dibuat: new Date().toISOString()
    }
    return [{ op: 'upsert', table: 'MutasiAset', row: m as unknown as { id: string } & Record<string, unknown> }]
  }
  const jumlahBerubah = !baru && jumlahText.trim() !== '' && Math.abs(jumlah - jumlahLama) >= 1e-9

  const simpan = () => {
    // emas: Antam/Tring memakai faktor hasil penyamaan ke harganya (dipertahankan selama bentuknya sama); perhiasan = kadar ÷ 24
    const faktor = !emas ? a.faktor || 1
      : PATOKAN_EMAS[bentuk] ? (!baru && emasAwal.bentuk === bentuk ? aset.faktor || 1 : 1)
        : Math.round((karat / 24) * 10000) / 10000
    const kode = emas ? kodeEmas(bentuk, karat) : a.kode.trim().toUpperCase()
    const row: Aset = { ...a, nama, kode, sumber_harga, faktor }
    const tgl = today()
    const ops: Op[] = [{ op: 'upsert', table: 'Aset', row: row as unknown as { id: string } & Record<string, unknown> }]
    // aset baru: jumlah yang sudah dimiliki dicatat sebagai kepemilikan awal (tanpa rekening, harga beli dari harga pasar)
    if (baru && jumlah > 0) {
      ops.push({
        op: 'upsert', table: 'MutasiAset',
        row: { id: uid(), tanggal: tgl, aset_id: row.id, tipe: 'beli', jumlah, nominal: 0, akun_id: '', kantong_id: '', catatan: 'Kepemilikan awal', oleh: '', dibuat: new Date().toISOString() }
      })
    }
    ops.push(...opsKoreksiJumlah(tgl))
    if (baru && sumber_harga === 'manual' && hargaSekarang > 0) {
      ops.push({ op: 'upsert', table: 'Harga', row: { id: `${tgl}_${row.id}`, tanggal: tgl, aset_id: row.id, harga: hargaSekarang, sumber: 'manual' } })
    }
    commit(ops)
    onClose()
    berhasil(`Aset ${nama} ${baru ? 'ditambahkan' : 'diperbarui'}${(baru && jumlah > 0) || jumlahBerubah ? ` · ${jumlahText} ${sat.label}` : ''}`)
    // harga otomatis: kirim dulu ke server, lalu minta harga pasarnya
    const sumberBerubah = sumber_harga !== aset.sumber_harga || kode !== aset.kode
    if ((baru || jumlahBerubah || sumberBerubah) && sumber_harga === 'auto') void ambilHarga(sync, updateHarga)
  }

  return (
    <Sheet title={aset.nama || 'Aset baru'} onClose={onClose}>
      <Field label="Jenis" as="div">
        <Segmented
          variant="scroll"
          value={a.jenis}
          options={OPSI_JENIS}
          onChange={jenis => set({ jenis, kode: '', sumber_harga: jenis === 'lainnya' ? 'manual' : 'auto' })}
        />
      </Field>
      {emas && (
        <Field label="Bentuk" as="div">
          <Segmented value={bentuk} options={OPSI_BENTUK_EMAS} onChange={setBentuk} />
        </Field>
      )}
      {emas && bentuk === 'perhiasan' && (
        <Field label="Kadar" as="div" hint="Lihat cap di perhiasan atau notanya. 24K = emas murni, 18K = 75% emas.">
          <Segmented variant="scroll" value={String(karat)} options={OPSI_KARAT} onChange={v => setKarat(Number(v))} />
        </Field>
      )}
      <Field label="Nama">
        <Input value={a.nama} placeholder={pakaiKode && a.kode ? a.kode : emas ? CONTOH_EMAS[bentuk] : CONTOH_NAMA[a.jenis] ?? 'mis. BBCA'} onChange={e => set({ nama: e.target.value })} />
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
      {reksadanaAuto && (
        <PilihReksadana
          kode={a.kode}
          namaAset={a.nama}
          onPilih={f => setA(prev => ({ ...prev, kode: f?.id ?? '', nama: prev.nama.trim() ? prev.nama : f?.nama ?? '' }))}
        />
      )}
      {emas && a.sumber_harga === 'auto' && (
        <p className="-mt-1.5 mb-3.5 rounded-2xl bg-zone px-3.5 py-2.5 text-[13px] text-ink-2">
          {PATOKAN_EMAS[bentuk]
            ? `Harga mengikuti ${PATOKAN_EMAS[bentuk]!.nama}. Setelah disimpan, buka aset ini → “Samakan dengan ${PATOKAN_EMAS[bentuk]!.nama}” → isi ${PATOKAN_EMAS[bentuk]!.petunjuk} sekali; selanjutnya ikut naik-turun tiap hari.`
            : `Dinilai dari kandungan emas murninya: gram × ${karat}K (${Math.round((karat / 24) * 1000) / 10}%) × harga emas murni hari ini, sama untuk toko mana pun. Harga jual sebenarnya tercatat saat kamu Jual.`}
        </p>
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
      <Field
        label={`Jumlah dimiliki sekarang (${sat.label})`}
        hint={
          jumlahBerubah ? `Dikoreksi dari ${String(+jumlahLama.toFixed(8)).replace('.', ',')} ${sat.label}. Saldo rekening tidak berubah; beli/jual pakai uang dicatat lewat tombol Beli/Jual di halaman Investasi.`
            : a.jenis === 'saham' ? '1 lot = 100 lembar.' : a.jenis === 'reksadana' ? 'Lihat jumlah unit di aplikasi reksadana (menu portofolio).' : 'Boleh dikosongkan dan diisi nanti lewat Beli.'
        }
      >
            <Input
              inputMode="decimal"
              value={jumlahText}
              placeholder={a.jenis === 'emas' ? 'mis. 2,5' : a.jenis === 'reksadana' ? 'mis. 1.523,4567' : 'mis. 10'}
              onChange={e => setJumlahText(e.target.value)}
            />
          </Field>
      {baru && (
        <>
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
        <Button variant="primary" grow disabled={!nama || (a.jenis === 'saham' && !a.kode.trim()) || (reksadanaAuto && !a.kode)} onClick={simpan}>Simpan</Button>
      </div>
    </Sheet>
  )
}
