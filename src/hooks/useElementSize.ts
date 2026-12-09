import { useEffect, useRef, useState } from 'react'

/** Ukuran elemen yang ikut berubah saat layar/kolom berubah. */
export function useElementSize<T extends HTMLElement>(initial = { width: 320, height: 200 }) {
  const ref = useRef<T>(null)
  const [size, setSize] = useState(initial)
  useEffect(() => {
    const el = ref.current
    if (!el) return
    const ro = new ResizeObserver(([e]) => setSize({ width: Math.floor(e.contentRect.width), height: Math.floor(e.contentRect.height) }))
    ro.observe(el)
    return () => ro.disconnect()
  }, [])
  return [ref, size] as const
}
