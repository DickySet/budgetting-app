import { AnimatePresence, motion } from 'motion/react'
import { labelHari, mutasi, rpDigits } from '../format'
import { saldoBerjalan, useLedgerRows, type BarisBuku, type JenisBaris } from '../hooks/useLedgerRows'
import type { Transaksi } from '../types'
import type { IconName } from './Icon'
import { Empty, Glyph, ListRow, RowValue } from './ui'
import { useAksiBaris } from './AksiBaris'

const IKON: Record<JenisBaris, IconName> = { masuk: 'in', keluar: 'out', transfer: 'transfer', beli: 'chart', jual: 'chart' }

/**
 * Daftar transaksi dikelompokkan per tanggal. Saldo berjalan tampil bila `saldoAwal` diberikan (satu rekening).
 * Tanpa `baris`, menampilkan semua transaksi.
 */
export function Ledger({ baris, limit, onEdit, saldoAwal }: { baris?: BarisBuku[]; limit?: number; onEdit: (t: Transaksi) => void; saldoAwal?: number }) {
  const semua = useLedgerRows()
  const aksi = useAksiBaris(onEdit)
  const list = (baris ?? semua).slice(0, limit)
  if (!list.length) return <Empty>Belum ada transaksi.</Empty>
  const saldo = saldoAwal !== undefined ? saldoBerjalan(list, saldoAwal) : null

  return (
    <div>
      <AnimatePresence initial={false}>
        {list.map((b, i) => {
          const arah = Math.sign(b.delta)
          const s = saldo?.get(b.key)
          return (
            <motion.div
              key={b.key}
              layout="position"
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.2 }}
            >
              {(i === 0 || list[i - 1].tanggal !== b.tanggal) && (
                <div className="pt-3.5 pb-1 text-[13px] font-medium text-ink-2">{labelHari(b.tanggal)}</div>
              )}
              <ListRow
                leading={<Glyph icon={IKON[b.jenis]} tone={arah > 0 ? 'in' : 'default'} />}
                title={b.judul}
                subtitle={b.sub}
                onClick={() => aksi.ubah(b)}
                trailing={
                  <RowValue
                    tone={arah > 0 ? 'in' : arah === 0 ? 'muted' : undefined}
                    sub={s !== undefined ? <span className={s < 0 ? 'text-down' : undefined}>saldo {s < 0 ? '−' : ''}{rpDigits(s)}</span> : undefined}
                  >
                    {mutasi(b.nominal, arah)}
                  </RowValue>
                }
              />
            </motion.div>
          )
        })}
      </AnimatePresence>
      <p className="mt-2 text-center text-[12px] text-ink-2 lg:hidden">Ketuk catatan untuk ubah atau hapus.</p>
      {aksi.lembar}
    </div>
  )
}
