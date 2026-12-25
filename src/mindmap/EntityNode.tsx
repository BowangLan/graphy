import { useLayoutEffect, useRef } from 'react'
import { cn } from '../components/ui/cn'
import { CloseIcon, PlusIcon } from '../components/ui/icons'
import type { EntityProperty } from '../graph/model'
import type { NodeContentProps } from './node-views'

export function EntityNode({
  data,
  entityType,
  isExpanded,
  isEditing,
  onChange,
  onDone,
}: NodeContentProps<`entity:${string}`>) {
  const typeLabel = entityType?.label ?? 'Entity'

  if (!isEditing) {
    return (
      <div
        className={cn(
          'pr-3 pl-1 transition-[padding] duration-200 ease-out motion-reduce:transition-none',
          isExpanded ? 'py-2.5' : 'py-3',
        )}
      >
        <div
          aria-hidden={!isExpanded}
          className={cn(
            'grid transition-[grid-template-rows,opacity,margin] duration-200 ease-out motion-reduce:transition-none',
            isExpanded
              ? 'mb-0.5 grid-rows-[1fr] opacity-100'
              : 'mb-0 grid-rows-[0fr] opacity-0',
          )}
        >
          <div className="overflow-hidden">
            <div className="text-[10px] font-medium tracking-wider text-muted uppercase">
              {typeLabel}
            </div>
          </div>
        </div>

        <div
          className={cn(
            'block w-full text-sm wrap-break-word whitespace-pre-wrap',
            isExpanded && 'font-medium',
          )}
        >
          {data.label || (
            <span className="font-normal text-muted">Untitled</span>
          )}
        </div>

        {data.properties.length > 0 && (
          <div
            aria-hidden={!isExpanded}
            className={cn(
              'grid transition-[grid-template-rows,opacity,margin] duration-200 ease-out motion-reduce:transition-none',
              isExpanded
                ? 'mt-2 grid-rows-[1fr] opacity-100'
                : 'mt-0 grid-rows-[0fr] opacity-0',
            )}
          >
            <div className="overflow-hidden">
              <dl className="flex flex-col gap-1 border-t border-border pt-2">
                {data.properties.map((prop, index) => (
                  <div
                    key={`${prop.key}-${index}`}
                    className="flex items-baseline justify-between gap-2 text-xs"
                  >
                    <dt className="shrink-0 text-muted">{prop.key}</dt>
                    <dd className="min-w-0 truncate text-right text-foreground">
                      {prop.value}
                    </dd>
                  </div>
                ))}
              </dl>
            </div>
          </div>
        )}
      </div>
    )
  }

  return (
    <EntityEditor
      typeLabel={typeLabel}
      label={data.label}
      properties={data.properties}
      onChange={(label, properties) => onChange({ label, properties })}
      onDone={onDone}
    />
  )
}

function EntityEditor({
  typeLabel,
  label,
  properties,
  onChange,
  onDone,
}: {
  typeLabel: string
  label: string
  properties: EntityProperty[]
  onChange: (label: string, properties: EntityProperty[]) => void
  onDone: () => void
}) {
  const inputRef = useRef<HTMLInputElement>(null)

  useLayoutEffect(() => {
    inputRef.current?.focus({ preventScroll: true })
    inputRef.current?.select()
  }, [])

  const updateProperty = (
    index: number,
    patch: Partial<EntityProperty>,
  ) => {
    onChange(
      label,
      properties.map((prop, i) => (i === index ? { ...prop, ...patch } : prop)),
    )
  }

  const removeProperty = (index: number) => {
    onChange(
      label,
      properties.filter((_, i) => i !== index),
    )
  }

  const addProperty = () => {
    onChange(label, [...properties, { key: '', value: '' }])
  }

  return (
    <div className="flex flex-col gap-2 py-2.5 pr-3 pl-1">
      <div className="text-[10px] font-medium tracking-wider text-muted uppercase">
        {typeLabel}
      </div>
      <input
        ref={inputRef}
        type="text"
        aria-label="Entity name"
        placeholder="Entity name…"
        className="w-full bg-transparent text-sm font-medium text-foreground outline-none placeholder:font-normal placeholder:text-muted"
        value={label}
        onChange={(event) => onChange(event.target.value, properties)}
        onKeyDown={(event) => {
          if (event.key === 'Enter' && !event.nativeEvent.isComposing) {
            event.preventDefault()
            onDone()
          }
        }}
      />
      <div className="flex flex-col gap-1.5 border-t border-border pt-2">
        {properties.map((prop, index) => (
          <div key={index} className="flex items-center gap-1">
            <input
              type="text"
              aria-label="Property key"
              placeholder="key"
              className="w-16 min-w-0 border border-border bg-background px-1.5 py-0.5 text-xs text-muted outline-none focus:border-border-strong focus:text-foreground"
              value={prop.key}
              onChange={(event) =>
                updateProperty(index, { key: event.target.value })
              }
              onKeyDown={(event) => {
                if (event.key === 'Enter' && !event.nativeEvent.isComposing) {
                  event.preventDefault()
                  onDone()
                }
              }}
            />
            <input
              type="text"
              aria-label="Property value"
              placeholder="value"
              className="min-w-0 flex-1 border border-border bg-background px-1.5 py-0.5 text-xs text-foreground outline-none focus:border-border-strong"
              value={prop.value}
              onChange={(event) =>
                updateProperty(index, { value: event.target.value })
              }
              onKeyDown={(event) => {
                if (event.key === 'Enter' && !event.nativeEvent.isComposing) {
                  event.preventDefault()
                  onDone()
                }
              }}
            />
            <button
              type="button"
              aria-label="Remove property"
              onClick={() => removeProperty(index)}
              className="flex size-5 shrink-0 items-center justify-center text-muted transition-colors hover:bg-hover hover:text-foreground"
            >
              <CloseIcon width={12} height={12} />
            </button>
          </div>
        ))}
        <button
          type="button"
          onClick={addProperty}
          className="flex items-center gap-1 self-start px-1 py-0.5 text-xs text-muted transition-colors hover:bg-hover hover:text-foreground"
        >
          <PlusIcon width={12} height={12} />
          Add property
        </button>
      </div>
    </div>
  )
}
