// Google Material Symbols (Rounded) 아이콘
// 이름은 https://fonts.google.com/icons 에서 찾아 그대로 쓰면 돼요. 예) <Icon name="qr_code_2" />
// 글꼴은 index.html 에서 불러와요.
import type { CSSProperties } from 'react'

type Props = {
  name: string
  /** 채운 모양 (탭바에서 선택된 아이콘 등) */
  filled?: boolean
  size?: number
  className?: string
}

export default function Icon({ name, filled, size, className }: Props) {
  const style: CSSProperties = {}
  if (filled) style.fontVariationSettings = "'FILL' 1"
  if (size) style.fontSize = size
  return (
    <span className={`icon${className ? ` ${className}` : ''}`} style={style} aria-hidden="true">
      {name}
    </span>
  )
}
