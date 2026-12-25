import { useLayoutEffect, useRef } from 'react'
import type { NodeContentProps } from './node-views'

const text = 'block w-full py-3 pr-3 pl-1 text-sm wrap-break-word whitespace-pre-wrap'

export function TextNode({
  data,
  isEditing,
  onChange,
  onDone,
}: NodeContentProps<'text'>) {
  if (!isEditing) {
    return data.text ? (
      <div className={text}>{data.text}</div>
    ) : (
      <div className={`${text} text-muted`}>Empty</div>
    )
  }
  return (
    <TextEditor
      value={data.text}
      onChange={(value) => onChange({ text: value })}
      onDone={onDone}
    />
  )
}

function TextEditor({
  value,
  onChange,
  onDone,
}: {
  value: string
  onChange: (value: string) => void
  onDone: () => void
}) {
  const ref = useRef<HTMLTextAreaElement>(null)

  useLayoutEffect(() => {
    ref.current?.focus({ preventScroll: true })
    ref.current?.select()
  }, [])

  return (
    <textarea
      ref={ref}
      rows={1}
      aria-label="Node text"
      placeholder="Type something…"
      className={`${text} field-sizing-content resize-none outline-none placeholder:text-muted`}
      value={value}
      onChange={(event) => onChange(event.target.value)}
      onKeyDown={(event) => {
        if (
          event.key === 'Enter' &&
          !event.shiftKey &&
          !event.nativeEvent.isComposing
        ) {
          event.preventDefault()
          onDone()
        }
      }}
    />
  )
}
