import { cn } from '../../../components/ui/cn'
import { useGraph } from '../../state/store'
import { parseNoteMentions } from './notes'

type Props = {
  notes: string
  onSelectNode: (nodeId: string) => void
  className?: string
}

/** Renders notes with lightweight Markdown lines and clickable `[[Entity Name]]` mention links. */
export function NotesPreview({ notes, onSelectNode, className }: Props) {
  const nodes = useGraph((graph) => graph.document.nodes)
  const trimmed = notes.trim()

  if (!trimmed) {
    return (
      <div className={cn('text-sm text-muted', className)}>
        No notes yet. Switch to Write to add context or link entities with{' '}
        <span className="text-foreground">[[Entity Name]]</span>.
      </div>
    )
  }

  const lines = notes.split('\n')

  return (
    <div
      data-canvas-interactive=""
      className={cn(
        'flex flex-col gap-1.5 text-sm leading-relaxed text-foreground',
        className,
      )}
    >
      {lines.map((rawLine, lineIndex) => {
        if (!rawLine.trim()) {
          return <div key={lineIndex} className="h-1.5" />
        }

        let content = rawLine
        let lineClass = 'wrap-break-word'
        let isBullet = false

        if (rawLine.startsWith('### ')) {
          content = rawLine.slice(4)
          lineClass = 'text-sm font-semibold text-foreground wrap-break-word'
        } else if (rawLine.startsWith('## ')) {
          content = rawLine.slice(3)
          lineClass = 'text-base font-semibold text-foreground wrap-break-word'
        } else if (rawLine.startsWith('# ')) {
          content = rawLine.slice(2)
          lineClass = 'text-lg font-semibold text-foreground wrap-break-word'
        } else if (/^\s*[-*]\s+/.test(rawLine)) {
          content = rawLine.replace(/^\s*[-*]\s+/, '')
          isBullet = true
        }

        const segments = parseNoteMentions(content, nodes)

        return (
          <div
            key={lineIndex}
            className={cn(
              isBullet && 'flex items-baseline gap-1.5 pl-1',
              lineClass,
            )}
          >
            {isBullet && <span className="shrink-0 text-muted">·</span>}
            <span className="min-w-0">
              {segments.map((segment, segIndex) => {
                if (segment.kind === 'text') {
                  return <span key={segIndex}>{segment.text}</span>
                }
                if (segment.targetId) {
                  const targetId = segment.targetId
                  return (
                    <button
                      key={segIndex}
                      type="button"
                      data-canvas-interactive=""
                      onClick={(event) => {
                        event.stopPropagation()
                        onSelectNode(targetId)
                      }}
                      className="inline border border-border-strong bg-background px-1 py-px text-foreground transition-colors hover:border-foreground hover:bg-hover"
                    >
                      {segment.label}
                    </button>
                  )
                }
                return (
                  <span
                    key={segIndex}
                    title="No matching node found"
                    className="inline border border-dashed border-border px-1 py-px text-muted"
                  >
                    {segment.label}
                  </span>
                )
              })}
            </span>
          </div>
        )
      })}
    </div>
  )
}
