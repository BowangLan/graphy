import { useLayoutEffect, useRef } from 'react'
import { onEnter } from '../on-enter'
import { nodeText } from './styles'

type Props = {
  value: string
  onChange: (value: string) => void
  onDone: () => void
}

export function TextEditor({ value, onChange, onDone }: Props) {
  const ref = useRef<HTMLTextAreaElement>(null)

  useLayoutEffect(() => {
    ref.current?.focus({ preventScroll: true })
    ref.current?.select()
  }, [])

  return (
    <textarea
      ref={ref}
      rows={1}
      aria-label="Node Text"
      placeholder="Type something…"
      className={`${nodeText} field-sizing-content resize-none outline-none placeholder:text-muted`}
      value={value}
      onChange={(event) => onChange(event.target.value)}
      onKeyDown={(event) => {
        // Shift+Enter adds a line.
        if (!event.shiftKey) onEnter(onDone)(event)
      }}
    />
  )
}
