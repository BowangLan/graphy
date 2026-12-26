import {
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent,
  type ReactNode,
} from 'react'
import { Button } from '../../../components/ui/button'
import { cn } from '../../../components/ui/cn'
import { Field } from '../../../components/ui/field'
import { Input } from '../../../components/ui/input'
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from '../../../components/ui/popover'
import {
  findAttribute,
  getAttributes,
  normalizeKey,
  valueError,
} from '../../../graph/attributes'
import { AttributeInput } from '../../entity-types/AttributeInput'
import { isDerivedKey } from '../../../graph/derived-attributes'
import type { EntityNodeType } from '../../../graph/model'
import * as ops from '../../../graph/operations'
import {
  getEditablePropertyStats,
  type PropertyStat,
} from '../../../graph/queries'
import { getSelectedNodeIds } from '../../../graph/state'
import { useGraph, useMindMapStore, useRun } from '../../state/store'

export type PropertyCellPopoverProps = {
  nodeId: string
  entityType: EntityNodeType
  mode: 'edit' | 'add'
  propertyKey?: string
  currentValue?: string
  existingKeys?: readonly string[]
  triggerClassName?: string
  triggerStyle?: CSSProperties
  triggerAriaLabel?: string
  triggerTitle?: string
  align?: 'start' | 'center' | 'end'
  side?: 'top' | 'bottom' | 'left' | 'right'
  children: ReactNode
}

type OpenSnapshot = {
  stats: PropertyStat[]
  selectedIds: readonly string[]
}

const MAX_SUGGESTIONS = 12

/** Contextual Base UI Popover for editing, adding, removing, or batch-updating entity properties. */
export function PropertyCellPopover({
  nodeId,
  entityType,
  mode,
  propertyKey = '',
  currentValue = '',
  existingKeys,
  triggerClassName,
  triggerStyle,
  triggerAriaLabel,
  triggerTitle,
  align = 'start',
  side = 'bottom',
  children,
}: PropertyCellPopoverProps) {
  const store = useMindMapStore()
  const run = useRun()

  const [open, setOpen] = useState(false)
  const [keyDraft, setKeyDraft] = useState(propertyKey)
  const [valueDraft, setValueDraft] = useState(currentValue)
  const [snapshot, setSnapshot] = useState<OpenSnapshot>({
    stats: [],
    selectedIds: [],
  })

  const keyInputRef = useRef<HTMLInputElement>(null)
  const valueInputRef = useRef<HTMLInputElement>(null)

  const handleOpenChange = (nextOpen: boolean) => {
    if (nextOpen) {
      const { document, selection } = store.getState().graph
      setSnapshot({
        stats: getEditablePropertyStats(document, entityType),
        selectedIds: getSelectedNodeIds(selection),
      })
      setKeyDraft(mode === 'edit' ? propertyKey : '')
      setValueDraft(mode === 'edit' ? currentValue : '')
    }
    setOpen(nextOpen)
  }

  useLayoutEffect(() => {
    if (!open) return
    const target = mode === 'add' ? keyInputRef.current : valueInputRef.current
    if (!target) return
    target.focus({ preventScroll: true })
    target.select()
  }, [open, mode])

  const effectiveKey = mode === 'edit' ? propertyKey : keyDraft
  const trimmedKey = effectiveKey.trim()

  const isMultiSelected =
    snapshot.selectedIds.length > 1 && snapshot.selectedIds.includes(nodeId)

  const readOnly = useGraph(({ document }) =>
    isDerivedKey(document, entityType, propertyKey),
  )
  const config = useGraph(({ document }) =>
    open ? document.entityTypes?.find((t) => t.type === entityType) : undefined,
  )
  const field = getAttributes(config).find(
    (f) => normalizeKey(f.key) === normalizeKey(trimmedKey),
  )
  const reserved = field?.kind === 'relationship'
  const selectionError = useGraph(({ document }) => {
    if (!open || !isMultiSelected) return
    for (const node of document.nodes) {
      if (!snapshot.selectedIds.includes(node.id) || node.type === entityType)
        continue
      const other = findAttribute(document, node.type, trimmedKey)
      if (other?.kind === 'relationship' || valueError(other, valueDraft))
        return 'This value cannot be applied to every selected type.'
    }
  })
  const invalid =
    reserved || !!selectionError || !!valueError(field, valueDraft)

  const keySuggestions = useMemo(() => {
    if (mode !== 'add') return []
    const existingSet = new Set(
      (existingKeys ?? []).map((entry) => entry.trim().toLowerCase()),
    )
    const unused: string[] = []
    const used: string[] = []
    for (const stat of snapshot.stats) {
      if (existingSet.has(stat.key.toLowerCase())) {
        used.push(stat.key)
      } else {
        unused.push(stat.key)
      }
    }
    return [...unused, ...used].slice(0, MAX_SUGGESTIONS)
  }, [mode, snapshot.stats, existingKeys])

  const valueSuggestions = useMemo(() => {
    if (!trimmedKey) return []
    const lowerKey = trimmedKey.toLowerCase()
    const stat = snapshot.stats.find(
      (entry) => entry.key.toLowerCase() === lowerKey,
    )
    if (!stat) return []
    return stat.distinctValues.slice(0, MAX_SUGGESTIONS)
  }, [snapshot.stats, trimmedKey])

  const handleSave = () => {
    if (!trimmedKey || invalid) return
    if (isMultiSelected) {
      run(ops.batchSetProperty(snapshot.selectedIds, trimmedKey, valueDraft))
    } else {
      run(ops.setEntityProperty(nodeId, trimmedKey, valueDraft))
    }
    setOpen(false)
  }

  const handleRemove = () => {
    if (!propertyKey) return
    run(ops.removeEntityProperty(nodeId, propertyKey))
    setOpen(false)
  }

  const handleInputKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.nativeEvent.isComposing) return
    if (event.key === 'Enter') {
      event.preventDefault()
      handleSave()
    } else if (event.key === 'Escape') {
      event.preventDefault()
      event.stopPropagation()
      setOpen(false)
    }
  }

  if (readOnly) {
    return (
      <div
        style={triggerStyle}
        className={triggerClassName}
        title={`${propertyKey} · Derived · ${currentValue || '—'}`}
      >
        {children}
      </div>
    )
  }

  const submitLabel = isMultiSelected
    ? `Apply to ${snapshot.selectedIds.length} Selected`
    : mode === 'add'
      ? 'Add Property'
      : 'Save'

  return (
    <Popover modal open={open} onOpenChange={handleOpenChange}>
      <PopoverTrigger
        tabIndex={-1}
        data-canvas-interactive=""
        aria-label={triggerAriaLabel}
        title={triggerTitle}
        style={triggerStyle}
        className={triggerClassName}
      >
        {children}
      </PopoverTrigger>
      <PopoverContent
        align={align}
        side={side}
        title={mode === 'add' ? 'Add Property' : propertyKey}
        className="w-72"
      >
        <div
          data-canvas-interactive=""
          className="flex flex-col gap-3"
          onKeyDown={(event) => event.stopPropagation()}
        >
          {mode === 'add' && (
            <div className="flex flex-col gap-2">
              <Field
                label="Property Key"
                error={reserved && 'Derived attributes are read-only.'}
              >
                <Input
                  ref={keyInputRef}
                  value={keyDraft}
                  placeholder="e.g. Status, Owner, Cost"
                  onChange={(event) => setKeyDraft(event.target.value)}
                  onKeyDown={handleInputKeyDown}
                />
              </Field>
              {keySuggestions.length > 0 && (
                <div className="flex flex-wrap gap-1">
                  {keySuggestions.map((suggestedKey) => {
                    const active =
                      suggestedKey.toLowerCase() === trimmedKey.toLowerCase()
                    return (
                      <button
                        key={suggestedKey}
                        type="button"
                        onClick={() => {
                          setKeyDraft(suggestedKey)
                          valueInputRef.current?.focus({ preventScroll: true })
                        }}
                        className={cn(
                          'border px-1.5 py-0.5 text-xs transition-colors',
                          active
                            ? 'border-foreground bg-hover text-foreground'
                            : 'border-border bg-background text-muted hover:border-muted hover:bg-hover hover:text-foreground',
                        )}
                      >
                        {suggestedKey}
                      </button>
                    )
                  })}
                </div>
              )}
            </div>
          )}

          <div className="flex flex-col gap-2">
            <AttributeInput
              field={field}
              label="Value"
              value={valueDraft}
              onChange={setValueDraft}
              inputRef={valueInputRef}
              onKeyDown={handleInputKeyDown}
            />
            {selectionError && (
              <p className="text-sm text-danger">{selectionError}</p>
            )}
            {(!field || field.kind === 'text' || field.kind === 'number') &&
              valueSuggestions.length > 0 && (
                <div className="flex flex-col gap-1">
                  <span className="text-xs font-medium text-muted">
                    Existing Values
                  </span>
                  <div className="flex max-h-24 flex-wrap gap-1 overflow-y-auto">
                    {valueSuggestions.map((suggestedValue) => {
                      const active = suggestedValue === valueDraft
                      return (
                        <button
                          key={suggestedValue}
                          type="button"
                          onClick={() => {
                            setValueDraft(suggestedValue)
                            valueInputRef.current?.focus({
                              preventScroll: true,
                            })
                          }}
                          className={cn(
                            'border px-1.5 py-0.5 text-xs tabular-nums transition-colors',
                            active
                              ? 'border-foreground bg-hover text-foreground'
                              : 'border-border bg-background text-muted hover:border-muted hover:bg-hover hover:text-foreground',
                          )}
                        >
                          {suggestedValue}
                        </button>
                      )
                    })}
                  </div>
                </div>
              )}
          </div>

          <div className="flex items-center justify-between gap-2 border-t border-border pt-2.5">
            {mode === 'edit' && !isMultiSelected ? (
              <Button
                type="button"
                variant="danger"
                size="small"
                onClick={handleRemove}
              >
                Remove Property
              </Button>
            ) : (
              <span className="text-xs text-muted tabular-nums">
                {isMultiSelected
                  ? `${snapshot.selectedIds.length} nodes selected`
                  : ''}
              </span>
            )}
            <Button
              type="button"
              variant="primary"
              size="small"
              disabled={!trimmedKey || invalid}
              onClick={handleSave}
            >
              {submitLabel}
            </Button>
          </div>
        </div>
      </PopoverContent>
    </Popover>
  )
}
