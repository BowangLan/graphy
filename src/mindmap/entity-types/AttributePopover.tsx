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
import { Checkbox } from '../../components/ui/checkbox'
import { Textarea } from '../../components/ui/textarea'
import {
  attributeError,
  getAttributes,
  normalizeKey,
} from '../../graph/attributes'
import {
  isEntityNode,
  type DerivedAttribute,
  type EntityAttribute,
  type EntityTypeConfig,
} from '../../graph/model'
import * as ops from '../../graph/operations'
import { computeSchemaTriples } from '../../graph/queries'
import { useEntityTypes, useGraph, useRun } from '../state/store'

const labels = {
  text: 'Text',
  number: 'Number',
  boolean: 'Boolean',
  date: 'Date',
  singleChoice: 'Single Choice',
  multipleChoice: 'Multiple Choice',
  relationship: 'Relationship',
} satisfies Record<EntityAttribute['kind'], string>

type Props = { entity: EntityTypeConfig; rule?: EntityAttribute }

export function AttributePopover({ entity, rule }: Props) {
  const run = useRun()
  const types = useEntityTypes()
  const doc = useGraph((graph) => graph.document)
  const [open, setOpen] = useState(false)
  const initialRelation: DerivedAttribute =
    rule?.kind === 'relationship'
      ? rule
      : {
          key: '',
          kind: 'relationship',
          target:
            types.find((t) => t.type !== entity.type)?.type ?? entity.type,
          direction: 'outgoing',
          cardinality: 'single',
        }
  const [relation, setRelation] = useState(initialRelation)
  const [name, setName] = useState('')
  const [required, setRequired] = useState(false)
  const [kind, setKind] = useState<EntityAttribute['kind']>('text')
  const [choices, setChoices] = useState('')
  const key = name.trim()
  const options = choices
    .split('\n')
    .map((v) => v.trim())
    .filter(Boolean)
  const field: EntityAttribute =
    kind === 'relationship'
      ? { ...relation, key, required }
      : kind === 'singleChoice' || kind === 'multipleChoice'
        ? { kind, key, required, options }
        : { kind, key, required }
  const error =
    open && key ? attributeError(doc, entity, rule?.key, field) : undefined
  const freeKeys = new Set<string>()
  if (open && !rule && kind !== 'relationship') {
    const declared = new Set(
      getAttributes(entity).map((f) => normalizeKey(f.key)),
    )
    for (const node of doc.nodes) {
      if (node.type !== entity.type || !isEntityNode(node)) continue
      for (const p of node.data.properties) {
        if (p.key.trim() && !declared.has(normalizeKey(p.key)))
          freeKeys.add(p.key.trim())
      }
    }
  }
  const label = (type: string) =>
    types.find((t) => t.type === type)?.label || type
  const outgoing = relation.direction === 'outgoing'
  const triples =
    open && kind === 'relationship'
      ? computeSchemaTriples(doc).filter(
          (t) =>
            t.fromType === (outgoing ? entity.type : relation.target) &&
            t.toType === (outgoing ? relation.target : entity.type),
        )
      : []
  const relationships = new Set(triples.map((t) => t.label).filter(Boolean))
  if (relation.relationship) relationships.add(relation.relationship)
  const count = triples.reduce(
    (sum, t) =>
      !relation.relationship || relation.relationship === t.label
        ? sum + t.count
        : sum,
    0,
  )
  const save = (next?: EntityAttribute) => {
    if (run(ops.editAttribute(entity.type, rule?.key, next))) setOpen(false)
  }
  return (
    <Popover
      open={open}
      onOpenChange={(value) => {
        if (value) {
          setRelation(initialRelation)
          setName(rule?.key ?? '')
          setKind(rule?.kind ?? 'text')
          setRequired(rule?.required ?? false)
          setChoices(rule && 'options' in rule ? rule.options.join('\n') : '')
        }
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
            <span className="flex w-full items-baseline justify-between gap-2">
              <span className="truncate text-foreground">{rule.key}</span>
              <span className="text-xs font-normal">
                {rule.required ? 'Required' : 'Optional'}
              </span>
            </span>
            <span className="max-w-full truncate text-xs font-normal">
              {rule.kind === 'relationship'
                ? `${rule.direction === 'outgoing' ? '→' : '←'} ${label(rule.target)} · ${rule.relationship ?? 'Any Relationship'} · ${rule.cardinality === 'single' ? 'Single' : 'Multiple'}`
                : labels[rule.kind]}
            </span>
          </>
        ) : (
          <>
            <PlusIcon /> Add Attribute
          </>
        )}
      </PopoverTrigger>
      <PopoverContent
        side="left"
        align="start"
        sideOffset={8}
        title={rule ? 'Edit Attribute' : 'Add Attribute'}
        className="w-80 max-w-[calc(100vw-2rem)] max-h-[min(85vh,var(--available-height))] overflow-y-auto"
      >
        <form
          className="flex flex-col gap-3"
          onSubmit={(event) => {
            event.preventDefault()
            if (key && !error) save(field)
          }}
        >
          <Field label="Attribute Name">
            <Input
              value={name}
              placeholder="e.g. Status"
              onChange={(event) => setName(event.target.value)}
            />
          </Field>
          {freeKeys.size > 0 && (
            <div className="flex flex-wrap gap-1">
              <span className="w-full text-xs text-muted">
                Use an Existing Property
              </span>
              {Array.from(freeKeys, (freeKey) => (
                <Button
                  key={freeKey}
                  size="small"
                  type="button"
                  onClick={() => setName(freeKey)}
                >
                  {freeKey}
                </Button>
              ))}
            </div>
          )}
          <Field label="Data Type">
            <Select
              value={kind}
              onValueChange={setKind}
              disabled={rule?.kind === 'relationship'}
              options={(Object.keys(labels) as EntityAttribute['kind'][]).map(
                (value) => ({
                  value,
                  label: labels[value],
                  disabled:
                    !!rule && value === 'relationship' && rule.kind !== value,
                }),
              )}
            />
          </Field>
          {'options' in field && (
            <Field label="Choices" description="Enter one option per line.">
              <Textarea
                value={choices}
                onChange={(event) => setChoices(event.target.value)}
                placeholder={'Planned\nActive\nComplete'}
              />
            </Field>
          )}
          {kind === 'relationship' && (
            <>
              <Field label="Connected Type">
                <Select
                  options={types.map((t) => ({
                    value: t.type,
                    label: t.label || t.type,
                  }))}
                  value={relation.target}
                  onValueChange={(target) =>
                    setRelation({
                      ...relation,
                      target,
                      relationship: undefined,
                    })
                  }
                />
              </Field>
              <Field label="Direction">
                <Select
                  options={[
                    {
                      value: 'outgoing',
                      label: `Outgoing · ${entity.label} → ${label(relation.target)}`,
                    },
                    {
                      value: 'incoming',
                      label: `Incoming · ${label(relation.target)} → ${entity.label}`,
                    },
                  ]}
                  value={relation.direction}
                  onValueChange={(direction) =>
                    setRelation({
                      ...relation,
                      direction,
                      relationship: undefined,
                    })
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
                  value={relation.relationship ?? ''}
                  onValueChange={(value) =>
                    setRelation({
                      ...relation,
                      relationship: value || undefined,
                    })
                  }
                />
              </Field>
              <Field
                label="Values"
                description={
                  relation.cardinality === 'single'
                    ? 'Use the first connected name in connection order.'
                    : 'Show all connected names in connection order.'
                }
              >
                <Select
                  options={[
                    { value: 'single', label: 'Single' },
                    { value: 'multiple', label: 'Multiple' },
                  ]}
                  value={relation.cardinality}
                  onValueChange={(cardinality) =>
                    setRelation({ ...relation, cardinality })
                  }
                />
              </Field>
            </>
          )}
          <Checkbox
            label="Required"
            checked={required}
            onCheckedChange={setRequired}
          />
          {error && (
            <p role="alert" className="text-sm text-danger">
              {error}
            </p>
          )}
          {rule && rule.kind !== 'relationship' && (
            <p className="text-xs text-muted">
              Removing this definition keeps existing values as custom
              properties.
            </p>
          )}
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
