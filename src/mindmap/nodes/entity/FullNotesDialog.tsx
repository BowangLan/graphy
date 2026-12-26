import { useMemo, useState } from 'react'
import { Button } from '../../../components/ui/button'
import { ChoiceGroup } from '../../../components/ui/choice-group'
import { Dialog, DialogContent } from '../../../components/ui/dialog'
import { PlusIcon } from '../../../components/ui/icons'
import { Textarea } from '../../../components/ui/textarea'
import { isEntityNode } from '../../../graph/model'
import { getEntityTypeConfig } from '../../../graph/node-types'
import * as ops from '../../../graph/operations'
import { useExploreStore } from '../../state/explore'
import { useEntityTypes, useGraph, useRun } from '../../state/store'
import { getCardRows } from './editor-rows'
import { NotesPreview } from './NotesPreview'
import { PropertyCellPopover } from './PropertyCellPopover'

export type FullNotesDialogProps = {
  onJumpToNode?: (nodeId: string) => void
}

type NotesMode = 'write' | 'preview'

const NOTES_MODE_OPTIONS = [
  { value: 'write', label: 'Write' },
  { value: 'preview', label: 'Preview' },
] as const

/** Centered dialog for reading and editing long-form Markdown notes with `[[Entity Name]]` links. */
export function FullNotesDialog({ onJumpToNode }: FullNotesDialogProps) {
  const run = useRun()
  const entityTypes = useEntityTypes()
  const fullNotesNodeId = useExploreStore((state) => state.fullNotesNodeId)
  const setFullNotesNode = useExploreStore((state) => state.setFullNotesNode)

  const node = useGraph((graph) =>
    fullNotesNodeId
      ? (graph.document.nodes.find(
          (candidate) => candidate.id === fullNotesNodeId,
        ) ?? null)
      : null,
  )

  const [mode, setMode] = useState<NotesMode>('write')

  const entityNode = node && isEntityNode(node) ? node : null
  const typeConfig = entityNode
    ? getEntityTypeConfig(entityTypes, entityNode.type)
    : undefined
  const typeLabel = typeConfig?.label ?? 'Entity'

  const properties = useMemo(
    () => entityNode ? getCardRows(typeConfig, entityNode.data.properties) : [],
    [entityNode, typeConfig],
  )

  const existingKeys = useMemo(
    () =>
      entityNode
        ? entityNode.data.properties
            .map((prop) => prop.key)
            .filter((k) => k.trim())
        : [],
    [entityNode],
  )

  const handleSelectMention = (targetId: string) => {
    run(ops.selectNodes([targetId]))
    setFullNotesNode(null)
    onJumpToNode?.(targetId)
  }

  return (
    <Dialog
      open={Boolean(entityNode)}
      onOpenChange={(open) => {
        if (!open) setFullNotesNode(null)
      }}
    >
      {entityNode && (
        <DialogContent
          className="max-w-2xl"
          title={entityNode.data.label || 'Untitled'}
          description={typeLabel}
          footer={
            <Button
              type="button"
              variant="primary"
              onClick={() => setFullNotesNode(null)}
            >
              Done
            </Button>
          }
        >
          <div className="flex flex-col gap-3">
            {/* Quick property summary header */}
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 border border-border bg-background px-3 py-2 text-sm tabular-nums">
              {properties.map((prop) => (
                <PropertyCellPopover
                  key={prop.key}
                  nodeId={entityNode.id}
                  entityType={entityNode.type}
                  mode="edit"
                  propertyKey={prop.key}
                  currentValue={prop.value}
                  triggerAriaLabel={`Edit ${prop.key}`}
                  triggerClassName="inline-flex items-baseline gap-1.5 px-1 py-0.5 text-left transition-colors hover:bg-hover"
                >
                  <span className="text-xs text-muted">
                    {prop.key}{prop.field?.required && ' *'}{prop.derivedValues && ' · Derived'}
                  </span>
                  <span className="text-foreground">
                    {prop.value.trim() || '—'}
                  </span>
                </PropertyCellPopover>
              ))}
              <PropertyCellPopover
                nodeId={entityNode.id}
                entityType={entityNode.type}
                mode="add"
                existingKeys={existingKeys}
                triggerAriaLabel="Add Property"
                triggerClassName="inline-flex h-6 items-center gap-1 px-1.5 text-xs font-medium text-muted transition-colors hover:bg-hover hover:text-foreground"
              >
                <PlusIcon width={10} height={10} />
                Add Property
              </PropertyCellPopover>
            </div>

            {/* Write / Preview mode switcher */}
            <div className="flex items-center justify-between gap-3">
              <ChoiceGroup
                label={<span className="sr-only">Notes Mode</span>}
                options={NOTES_MODE_OPTIONS}
                value={mode}
                onValueChange={setMode}
                className="grid grid-cols-2 border border-border"
                optionClassName="h-7 px-3 text-sm"
              />
              <span className="text-xs text-muted">
                Use [[Entity Name]] to link directly to another node.
              </span>
            </div>

            {mode === 'write' ? (
              <Textarea
                aria-label="Entity Notes"
                value={entityNode.data.notes ?? ''}
                placeholder="Write Markdown notes, runbooks, RFCs, or critiques… Use [[Entity Name]] to link nodes."
                onChange={(event) =>
                  run(ops.setEntityNotes(entityNode.id, event.target.value))
                }
                className="min-h-[320px] border-border-strong bg-background text-base leading-relaxed"
              />
            ) : (
              <div className="min-h-[320px] border border-border bg-background p-3">
                <NotesPreview
                  notes={entityNode.data.notes ?? ''}
                  onSelectNode={handleSelectMention}
                  className="text-base"
                />
              </div>
            )}
          </div>
        </DialogContent>
      )}
    </Dialog>
  )
}
