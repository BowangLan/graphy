import { memo } from 'react'
import type { NodeContentProps } from '../node-views'
import { nodeText } from './styles'
import { TextEditor } from './TextEditor'

export const TextNode = memo(function TextNode({
  data,
  isEditing,
  onChange,
  onDone,
}: NodeContentProps<'text'>) {
  if (isEditing) {
    return (
      <TextEditor
        value={data.text}
        onChange={(text) => onChange({ text })}
        onDone={onDone}
      />
    )
  }
  return data.text ? (
    <div className={nodeText}>{data.text}</div>
  ) : (
    <div className={`${nodeText} text-muted`}>Empty</div>
  )
})
