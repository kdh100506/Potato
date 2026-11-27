import { useEffect, useState } from 'react'

const read = () => location.hash.replace(/^#/, '') || '/'

/** 주소의 # 뒤 경로 (예: #/zone/hallasan → /zone/hallasan) */
export function useHashPath() {
  const [path, setPath] = useState(read)
  useEffect(() => {
    const onChange = () => {
      setPath(read())
      window.scrollTo(0, 0)
    }
    window.addEventListener('hashchange', onChange)
    return () => window.removeEventListener('hashchange', onChange)
  }, [])
  return path
}
