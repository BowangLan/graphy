import { useLayoutEffect, useRef } from 'react'
import { PlusIcon } from '../../../components/ui/icons'
import { getEditorRows } from './editor-rows'
import { AttributeInput } from '../../entity-types/AttributeInput'
import type {
  EntityNodeData,
  EntityProperty,
  EntityTypeConfig,
} from '../../../graph/model'
import { useEventCallback } from '../../../hooks/use-event-callback'
import { onEnter } from '../on-enter'
import { EntityTypeLabel } from './EntityTypeLabel'
import { PropertyRow } from './PropertyRow'

type Props = {
  entity?: EntityTypeConfig
  typeLabel: string
  data: EntityNodeData
  onChange: (data: EntityNodeData) => void
  onDone: () => void
}

export function EntityEditor({
  entity,
  typeLabel,
  data,
  onChange,
  onDone,
}: Props) {
  const { label } = data
  const { rows, custom, reservedKeys, properties } = getEditorRows(
    entity,
    data.properties,
  )
  const inputRef = useRef<HTMLInputElement>(null)

  useLayoutEffect(() => {
    inputRef.current?.focus({ preventScroll: true })
    inputRef.current?.select()
  }, [])

  const changeProperty = useEventCallback(
    (index: number, change: Partial<EntityProperty>) =>
      onChange({
        ...data,
        properties: properties.map((property, i) =>
          i === index ? { ...property, ...change } : property,
        ),
      }),
  )
  const removeProperty = useEventCallback((index: number) =>
    onChange({ ...data, properties: properties.filter((_, i) => i !== index) }),
  )
  const addProperty = () =>
    onChange({ ...data, properties: [...properties, { key: '', value: '' }] })

  return (
    <div className="flex flex-col gap-1.5 pr-2.5 pl-1">
      <EntityTypeLabel label={typeLabel} />
      <input
        ref={inputRef}
        type="text"
        aria-label="Entity Name"
        placeholder="Entity name…"
        className="w-full bg-transparent text-base font-medium text-foreground outline-none placeholder:font-normal placeholder:text-muted"
        value={label}
        onChange={(event) =>
          onChange({ ...data, properties, label: event.target.value })
        }
        onKeyDown={onEnter(onDone)}
      />
      {rows.length > 0 && (
        <div className="flex flex-col gap-2 border-t border-border pt-2">
          {rows.map(({ field, key, value, index, derivedValues }) =>
            derivedValues ? (
              <div key={key} className="flex min-w-0 flex-col gap-1">
                <span className="text-xs font-medium wrap-break-word text-muted">
                  {key}
                  {field?.required && ' *'} · Derived
                </span>
                <span className="text-sm wrap-break-word">
                  {value || (
                    <span
                      className={field?.required ? 'text-danger' : 'text-muted'}
                    >
                      {field?.required ? 'Connection Required' : '—'}
                    </span>
                  )}
                </span>
              </div>
            ) : (
              <AttributeInput
                key={key}
                inNode
                field={field}
                value={value}
                onKeyDown={onEnter(onDone)}
                onChange={(next) => {
                  if (index !== undefined)
                    changeProperty(index, { value: next })
                  else
                    onChange({
                      ...data,
                      properties: [...properties, { key, value: next }],
                    })
                }}
              />
            ),
          )}
        </div>
      )}
      <div className="flex flex-col gap-1 border-t border-border pt-1.5">
        {rows.length > 0 && custom.length > 0 && (
          <span className="text-xs font-medium text-muted">
            Custom Properties
          </span>
        )}
        {custom.map(({ index }) => (
          <PropertyRow
            key={index}
            index={index}
            property={properties[index]}
            reservedKeys={reservedKeys}
            onChange={changeProperty}
            onRemove={removeProperty}
            onDone={onDone}
          />
        ))}
        <button
          type="button"
          onClick={addProperty}
          className="flex items-center gap-1 self-start px-1 py-0.5 text-sm text-muted transition-colors hover:bg-hover hover:text-foreground"
        >
          <PlusIcon width={10} height={10} />
          {rows.length ? 'Add Custom Property' : 'Add Property'}
        </button>
      </div>
    </div>
  )
}
