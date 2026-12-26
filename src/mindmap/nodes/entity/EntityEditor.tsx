import { useLayoutEffect, useRef } from 'react'
import { PlusIcon } from '../../../components/ui/icons'
import { getAttributes, normalizeKey } from '../../../graph/attributes'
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
  const properties = data.properties.filter((p) => !p.derivedValues)
  const derived = data.properties.filter((p) => p.derivedValues)
  const fields = getAttributes(entity)
  const reservedKeys = [...fields, ...derived].map((p) => normalizeKey(p.key))
  const manual = fields.filter((field) => field.kind !== 'relationship')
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
      <div className="flex flex-col gap-1 border-t border-border pt-1.5">
        {manual.map((field) => {
          const index = properties.findIndex(
            (p) => normalizeKey(p.key) === normalizeKey(field.key),
          )
          return (
            <AttributeInput
              key={field.key}
              inNode
              field={field}
              value={properties[index]?.value ?? ''}
              onKeyDown={onEnter(onDone)}
              onChange={(value) => {
                if (index >= 0) changeProperty(index, { value })
                else
                  onChange({
                    ...data,
                    properties: [...properties, { key: field.key, value }],
                  })
              }}
            />
          )
        })}
        {properties.map((property, index) =>
          manual.some(
            (field) => normalizeKey(field.key) === normalizeKey(property.key),
          ) ? null : (
            <PropertyRow
              key={`custom-${index}`}
              index={index}
              property={property}
              reservedKeys={reservedKeys}
              onChange={changeProperty}
              onRemove={removeProperty}
              onDone={onDone}
            />
          ),
        )}
        {derived.map((p) => (
          <div key={p.key} className="flex justify-between gap-2 text-sm">
            <span className="text-muted">
              {p.key}
              {fields.find((f) => f.key === p.key)?.required && ' *'} · Derived
            </span>
            <span className="min-w-0 text-right wrap-break-word">
              {p.value || '—'}
            </span>
          </div>
        ))}
        <button
          type="button"
          onClick={addProperty}
          className="flex items-center gap-1 self-start px-1 py-0.5 text-sm text-muted transition-colors hover:bg-hover hover:text-foreground"
        >
          <PlusIcon width={10} height={10} />
          Add Property
        </button>
      </div>
    </div>
  )
}
