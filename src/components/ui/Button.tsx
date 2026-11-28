import type { ButtonHTMLAttributes, ReactNode } from 'react'

type Variant = 'primary' | 'secondary' | 'grey' | 'danger' | 'text'
type Size = 'lg' | 'md' | 'sm'

type CommonProps = {
  variant?: Variant
  size?: Size
  /** 가로 100% */
  block?: boolean
  loading?: boolean
  children: ReactNode
}

type ButtonProps = CommonProps & ButtonHTMLAttributes<HTMLButtonElement> & { href?: undefined }
type LinkProps = CommonProps & { href: string; className?: string; /** 새 탭으로 열기 (바깥 사이트) */ external?: boolean }

function classes({ variant = 'primary', size = 'lg', block, loading }: CommonProps, extra?: string) {
  return ['btn', `btn-${variant}`, `btn-${size}`, block && 'btn-block', loading && 'btn-loading', extra]
    .filter(Boolean)
    .join(' ')
}

/**
 * 버튼. href를 주면 링크(<a>)로 그린다.
 * <Button>확인</Button>
 * <Button variant="secondary" size="md" href="#/place">관광지 관리</Button>
 */
export default function Button(props: ButtonProps | LinkProps) {
  const { variant, size, block, loading, children } = props
  const content = (
    <>
      {loading && <span className="btn-spinner" />}
      <span className="btn-label">{children}</span>
    </>
  )

  if (props.href !== undefined) {
    return (
      <a
        className={classes({ variant, size, block, loading, children }, props.className)}
        href={props.href}
        {...(props.external ? { target: '_blank', rel: 'noopener noreferrer' } : {})}
      >
        {content}
      </a>
    )
  }

  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  const { variant: _v, size: _s, block: _b, loading: _l, children: _c, className, disabled, type, ...rest } = props
  return (
    <button
      {...rest}
      type={type ?? 'button'}
      disabled={disabled || loading}
      className={classes({ variant, size, block, loading, children }, className)}
    >
      {content}
    </button>
  )
}
