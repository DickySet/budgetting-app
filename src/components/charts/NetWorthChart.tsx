import { useState } from 'react'
import { motion } from 'motion/react'
import type { TitikKekayaan } from '../../calc'
import { rp, rpShort, rpShortSigned } from '../../format'
import { softSpring } from '../../lib/motion'
import { useElementSize } from '../../hooks/useElementSize'

const BLN = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des']
const labelBulan = (iso: string) => `${BLN[Number(iso.slice(5, 7)) - 1]} ${iso.slice(2, 4)}`
const M = { top: 40, right: 16, bottom: 28, left: 16 }
const textCls = 'fill-ink-2 text-[13px] font-medium [paint-order:stroke] stroke-[var(--strip)] stroke-[4px]'

/**
 * Kekayaan bersih per bulan sebagai massa bertingkat. Bulan terpilih (default: sekarang) paling terang;
 * geser jari untuk melihat bulan lain.
 */
export function NetWorthChart({ data }: { data: TitikKekayaan[] }) {
  const [ref, { width: W, height: H }] = useElementSize<HTMLDivElement>({ width: 360, height: 180 })
  const [sel, setSel] = useState<number | null>(null)
  const n = data.length

  if (n < 2) {
    return <p className="py-6 text-[15px] text-ink-2">Grafik kekayaan muncul setelah ada catatan lebih dari satu bulan.</p>
  }

  const ih = H - M.top - M.bottom
  const vals = data.map(d => d.total)
  const max = Math.max(...vals)
  const min = Math.min(...vals)
  const span = max - min || Math.abs(max) || 1
  const lo = Math.max(0, min - span * 0.6) // skala diisi data; nilai dasar ditulis di garis bawah
  const colW = (W - M.left - M.right) / n
  const y = (v: number) => M.top + ih - ((v - lo) / (max - lo || 1)) * ih
  const x = (i: number) => M.left + i * colW
  const base = M.top + ih

  let path = `M${x(0)},${base}`
  data.forEach((d, i) => (path += `V${y(d.total).toFixed(1)}H${x(i + 1).toFixed(1)}`))
  path += `V${base}Z`

  const idx = sel ?? n - 1
  const p = data[idx]
  const labelX = Math.min(Math.max(x(idx) + colW / 2, M.left + 52), W - M.right - 52)
  const prev = idx > 0 ? data[idx - 1].total : null

  const pick = (e: React.PointerEvent) => {
    const r = ref.current!.getBoundingClientRect()
    setSel(Math.min(n - 1, Math.max(0, Math.floor((e.clientX - r.left - M.left) / colW))))
  }

  return (
    <div
      ref={ref}
      className="relative h-44 touch-pan-y"
      onPointerDown={pick}
      onPointerMove={e => (e.buttons || e.pointerType === 'mouse') && pick(e)}
      onPointerLeave={() => setSel(null)}
      role="img"
      aria-label={`Kekayaan bersih ${n} bulan terakhir, dari ${rp(data[0].total)} menjadi ${rp(data[n - 1].total)}`}
    >
      <svg viewBox={`0 0 ${W} ${H}`} className="absolute inset-0 size-full">
        <motion.path
          d={path}
          className="fill-ink/25"
          initial={{ scaleY: 0 }}
          animate={{ scaleY: 1 }}
          transition={softSpring}
          style={{ transformBox: 'fill-box', originY: 1 }}
        />
        <motion.rect
          className="fill-ink"
          initial={false}
          animate={{ x: x(idx), y: y(p.total), height: base - y(p.total) }}
          width={Math.max(1, colW)}
          transition={softSpring}
        />
        <line className="stroke-rule-strong" x1={M.left} x2={W - M.right} y1={base} y2={base} />
        <motion.g initial={false} animate={{ x: labelX }} transition={softSpring}>
          <text className="fill-ink font-display text-[15px] font-semibold [paint-order:stroke] stroke-[var(--strip)] stroke-[4px]" y={y(p.total) - 12} textAnchor="middle">
            {rpShort(p.total)}
          </text>
          {prev !== null && <text className={textCls} y={y(p.total) - 30} textAnchor="middle">{rpShortSigned(p.total - prev)}</text>}
        </motion.g>
        <text className={textCls} x={M.left} y={H - 8}>{labelBulan(data[0].tanggal)}</text>
        <text className={textCls} x={W - M.right} y={H - 8} textAnchor="end">{idx === n - 1 ? 'Sekarang' : labelBulan(data[n - 1].tanggal)}</text>
        {idx !== 0 && idx !== n - 1 && (
          <text className="fill-ink text-[13px] font-medium" x={labelX} y={H - 8} textAnchor="middle">{labelBulan(p.tanggal)}</text>
        )}
        <text className={textCls} x={M.left + 6} y={base - 8}>dasar {rpShort(lo)}</text>
      </svg>
    </div>
  )
}
