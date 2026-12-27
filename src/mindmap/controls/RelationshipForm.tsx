import { useMemo } from 'react'
import { Button } from '../../components/ui/button'
import { cn } from '../../components/ui/cn'
import { Input } from '../../components/ui/input'
import type { MindMapNode } from '../../graph/model'
import { getNodeDisplayLabel } from '../../graph/queries'
import { useGraph } from '../state/store'
import { suggestVerbs } from './suggest-verbs'

type Props = {
  mode: 'label' | 'matrix' | 'pair'
  from?: MindMapNode
  to?: MindMapNode
  value: string
  onChange: (value: string) => void
  onCommit: (value: string) => void
  onSwap?: () => void
}

const inputs = {
  label: ['Relationship Label', 'e.g. DEPENDS_ON'],
  matrix: ['Custom Relationship Verb', 'Custom verb…'],
  pair: ['Relationship Verb', 'Verb (optional)'],
}

export function RelationshipForm({ mode, from, to, value, onChange, onCommit, onSwap }: Props) {
  const document = useGraph((graph) => graph.document)
  const verbs = useMemo(() => (from && to ? suggestVerbs(document, from.type, to.type) : []), [document, from, to])
  const [label, placeholder] = inputs[mode]
  const pair = mode === 'pair'
  const editing = mode === 'label'
  const input = (
    <form
      onSubmit={(event) => {
        event.preventDefault()
        onCommit(value)
      }}
      className="flex items-center gap-1.5"
    >
      <Input
        autoFocus={mode !== 'matrix'}
        aria-label={label}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        placeholder={placeholder}
        className="h-7 flex-1 text-xs"
      />
      <Button type="submit" variant="primary" size="small">
        {editing ? 'Save' : 'Connect'}
      </Button>
    </form>
  )
  return (
    <>
      {from && to && (
        <div
          className={cn(
            'flex min-w-0 items-center justify-between gap-2 border border-border bg-background px-2 text-xs',
            mode === 'matrix' ? 'py-1.5' : 'py-1',
          )}
        >
          <div className={cn('flex min-w-0 items-center', pair ? 'gap-1' : 'gap-1.5')}>
            <span className="truncate text-foreground">{getNodeDisplayLabel(from)}</span>
            <span className="shrink-0 text-muted">→</span>
            <span className="truncate text-foreground">{getNodeDisplayLabel(to)}</span>
          </div>
          {onSwap && (
            <Button
              type="button"
              variant="ghost"
              size="small"
              onClick={onSwap}
              className="h-5 shrink-0 px-1.5 text-xs"
            >
              Swap
            </Button>
          )}
        </div>
      )}
      {editing && input}
      {verbs.length > 0 && (
        <div className="flex flex-col gap-1">
          {!pair && <span className="text-xs text-muted">Suggested Verbs</span>}
          <div className="flex flex-wrap gap-1">
            {verbs.map((verb) => (
              <button
                key={verb}
                type="button"
                onClick={() => onCommit(verb)}
                className={cn(
                  'border border-border bg-background text-xs text-foreground transition-colors hover:border-border-strong hover:bg-hover',
                  pair ? 'h-6 px-1.5' : 'h-7 px-2',
                )}
              >
                {verb}
              </button>
            ))}
          </div>
        </div>
      )}
      {!editing && input}
    </>
  )
}
