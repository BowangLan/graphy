import type { ViewKind } from '../state/explore'

const PATHS: Record<ViewKind, string> = {
  graph: 'M2 2.5h4v4H2zM10 5h4v4h-4zM4 10.5h4v3H4zM6 4.5h2v2.5h2M5 10.5v-4',
  sheet: 'M2 2.5h12v11H2zM2 6h12M2 9.75h12M6 6v7.5',
  board: 'M2 2.5h3v11H2zM6.5 2.5h3v7h-3zM11 2.5h3v9h-3z',
  timeline: 'M1.5 12.5h13M4 10.5v4M12 10.5v4M2.5 2.5h6V5h-6zM7.5 6.5h6V9h-6z',
  matrix: 'M2 2.5h12v11H2zM6 2.5v11M10 2.5v11M2 6.25h12M2 9.75h12',
}

type Props = { kind: ViewKind; size?: number; className?: string }

export function ViewKindIcon({ kind, size = 13, className }: Props) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 16 16"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      aria-hidden="true"
      className={className}
    >
      <path d={PATHS[kind]} />
    </svg>
  )
}
