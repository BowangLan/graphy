import { useState } from 'react'
import { Button } from '../../components/ui/button'
import { Field } from '../../components/ui/field'
import { PlusIcon } from '../../components/ui/icons'
import { Input } from '../../components/ui/input'
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from '../../components/ui/popover'
import { Select } from '../../components/ui/select'
import { changeDerivedAttribute } from '../../graph/derived-attributes'
import {
  isEntityNode,
  type DerivedAttribute,
  type EntityTypeConfig,
} from '../../graph/model'
import * as ops from '../../graph/operations'
import { computeSchemaTriples } from '../../graph/queries'
import { useEntityTypes, useGraph, useRun } from '../state/store'

type Props = { entity: EntityTypeConfig; rule?: DerivedAttribute }

export function DerivedAttributePopover({ entity, rule }: Props) {
  const run = useRun()
  const types = useEntityTypes()
  const doc = useGraph((graph) => graph.document)
  const [open, setOpen] = useState(false)
  const initial: DerivedAttribute = rule ?? {
    key: '',
    target: types.find((t) => t.type !== entity.type)?.type ?? entity.type,
    direction: 'outgoing',
    cardinality: 'single',
  }
  const [draft, setDraft] = useState(initial)
  const label = (type: string) =>
    types.find((t) => t.type === type)?.label || type
  const key = draft.key.trim()
  const normalized = key.toLowerCase()
  const duplicate =
    entity.derivedAttributes?.some(
      (item) => item !== rule && item.key.toLowerCase() === normalized,
    ) ||
    (open &&
      doc.nodes.some(
        (node) =>
          node.type === entity.type &&
          isEntityNode(node) &&
          node.data.properties.some(
            (p) =>
              !p.derivedValues && p.key.trim().toLowerCase() === normalized,
          ),
      ))
  const error =
    key &&
    (duplicate
      ? 'This name is already in use.'
      : normalized.startsWith('__')
        ? 'Names beginning with __ are reserved.'
        : undefined)
  const outgoing = draft.direction === 'outgoing'
  const triples = open
    ? computeSchemaTriples(doc).filter(
        (t) =>
          t.fromType === (outgoing ? entity.type : draft.target) &&
          t.toType === (outgoing ? draft.target : entity.type),
      )
    : []
  const relationships = new Set(triples.map((t) => t.label).filter(Boolean))
  if (draft.relationship) relationships.add(draft.relationship)
  const count = triples.reduce(
    (sum, t) =>
      !draft.relationship || draft.relationship === t.label
        ? sum + t.count
        : sum,
    0,
  )
  const save = (next?: DerivedAttribute) => {
    run(
      ops.updateEntityType(
        entity.type,
        changeDerivedAttribute(entity, rule?.key, next),
      ),
    )
    setOpen(false)
  }
  return (
    <Popover
      open={open}
      onOpenChange={(value) => {
        if (value) setDraft(initial)
        setOpen(value)
      }}
    >
      <PopoverTrigger
        render={<Button variant={rule ? 'ghost' : 'secondary'} />}
        className={
          rule
            ? 'h-auto min-h-9 flex-col items-start gap-0 px-2 py-1.5'
            : undefined
        }
      >
        {rule ? (
          <>
            <span className="max-w-full truncate text-foreground">
              {rule.key}
            </span>
            <span className="max-w-full truncate text-xs font-normal">
              {rule.direction === 'outgoing' ? '→' : '←'} {label(rule.target)} ·{' '}
              {rule.relationship ?? 'Any Relationship'} ·{' '}
              {rule.cardinality === 'single' ? 'Single' : 'Multiple'}
            </span>
          </>
        ) : (
          <>
            <PlusIcon /> Add Derived Attribute
          </>
        )}
      </PopoverTrigger>
      <PopoverContent
        side="left"
        align="start"
        sideOffset={8}
        title={rule ? 'Edit Derived Attribute' : 'Add Derived Attribute'}
        className="w-80 max-w-[calc(100vw-2rem)] max-h-[min(85vh,var(--available-height))] overflow-y-auto"
      >
        <form
          className="flex flex-col gap-3"
          onSubmit={(event) => {
            event.preventDefault()
            if (key && !error) save({ ...draft, key })
          }}
        >
          <Field label="Attribute Name" error={error}>
            <Input
              value={draft.key}
              placeholder={label(draft.target)}
              onChange={(event) =>
                setDraft({ ...draft, key: event.target.value })
              }
            />
          </Field>
          <Field label="Connected Type">
            <Select
              options={types.map((t) => ({
                value: t.type,
                label: t.label || t.type,
              }))}
              value={draft.target}
              onValueChange={(target) =>
                setDraft({ ...draft, target, relationship: undefined })
              }
            />
          </Field>
          <Field label="Direction">
            <Select
              options={[
                {
                  value: 'outgoing',
                  label: `Outgoing · ${entity.label} → ${label(draft.target)}`,
                },
                {
                  value: 'incoming',
                  label: `Incoming · ${label(draft.target)} → ${entity.label}`,
                },
              ]}
              value={draft.direction}
              onValueChange={(direction) =>
                setDraft({ ...draft, direction, relationship: undefined })
              }
            />
          </Field>
          <Field
            label="Relationship"
            description={`${count} matching connection${count === 1 ? '' : 's'}`}
          >
            <Select
              options={[
                { value: '', label: 'Any Relationship' },
                ...Array.from(relationships, (value) => ({
                  value,
                  label: value,
                })),
              ]}
              value={draft.relationship ?? ''}
              onValueChange={(value) =>
                setDraft({ ...draft, relationship: value || undefined })
              }
            />
          </Field>
          <Field
            label="Values"
            description={
              draft.cardinality === 'single'
                ? 'Use the first connected name in connection order.'
                : 'Show all connected names in connection order.'
            }
          >
            <Select
              options={[
                { value: 'single', label: 'Single' },
                { value: 'multiple', label: 'Multiple' },
              ]}
              value={draft.cardinality}
              onValueChange={(cardinality) =>
                setDraft({ ...draft, cardinality })
              }
            />
          </Field>
          <div className="flex justify-end gap-1.5">
            {rule && (
              <Button
                type="button"
                variant="danger"
                className="mr-auto"
                onClick={() => save()}
              >
                Remove
              </Button>
            )}
            <Button
              type="button"
              variant="ghost"
              onClick={() => setOpen(false)}
            >
              Cancel
            </Button>
            <Button type="submit" variant="primary" disabled={!key || !!error}>
              Save
            </Button>
          </div>
        </form>
      </PopoverContent>
    </Popover>
  )
}
