import { useCallback, useState } from 'react'

/** useState yang ikut tersimpan di localStorage (untuk preferensi tampilan kecil). */
export function usePersistentState<T>(key: string | undefined, initial: T) {
  const [value, setValue] = useState<T>(() => {
    if (!key) return initial
    try {
      const raw = localStorage.getItem(key)
      return raw === null ? initial : (JSON.parse(raw) as T)
    } catch {
      return initial
    }
  })
  const set = useCallback(
    (next: T) => {
      setValue(next)
      if (key) localStorage.setItem(key, JSON.stringify(next))
    },
    [key]
  )
  return [value, set] as const
}

/** Buka/tutup yang diingat, mis. grafik yang disembunyikan. */
export function useToggle(key: string | undefined, initial = false) {
  const [open, setOpen] = usePersistentState(key, initial)
  return [open, () => setOpen(!open)] as const
}
