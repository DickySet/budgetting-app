import { useEffect, useState } from 'react'

export function useMediaQuery(query: string) {
  const [match, setMatch] = useState(() => matchMedia(query).matches)
  useEffect(() => {
    const mq = matchMedia(query)
    const update = () => setMatch(mq.matches)
    update()
    mq.addEventListener('change', update)
    return () => mq.removeEventListener('change', update)
  }, [query])
  return match
}

/** Layar laptop/desktop: tampilan laporan, bukan tampilan HP. Sama dengan breakpoint `lg` Tailwind. */
export const useIsDesktop = () => useMediaQuery('(min-width: 1024px)')
