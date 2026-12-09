import { useEffect } from 'react'

let locks = 0

/** Kunci scroll halaman selama komponen tampil (aman untuk beberapa sheet bertumpuk). */
export function useScrollLock() {
  useEffect(() => {
    if (locks++ === 0) document.body.style.overflow = 'hidden'
    return () => {
      if (--locks === 0) document.body.style.overflow = ''
    }
  }, [])
}
