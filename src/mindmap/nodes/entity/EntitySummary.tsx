import { cn } from '../../../components/ui/cn'
import type { EntityNodeData } from '../../../graph/model'
import { Collapsible } from './Collapsible'
import { EntityProperties } from './EntityProperties'
import { EntityTypeLabel } from './EntityTypeLabel'

type Props = {
  typeLabel: string
  data: EntityNodeData
  isExpanded: boolean
}

/** An entity that isn't being edited. Expands to show its type and properties. */
export function EntitySummary({ typeLabel, data, isExpanded }: Props) {
  return (
    <div className="pr-2.5 pl-1">
      <Collapsible isOpen={isExpanded} className={isExpanded ? 'mb-0.5' : 'mb-0'}>
        <EntityTypeLabel label={typeLabel} />
      </Collapsible>

      <div
        className={cn(
          'block w-full text-base wrap-break-word whitespace-pre-wrap',
          isExpanded && 'font-medium',
        )}
      >
        {data.label || <span className="font-normal text-muted">Untitled</span>}
      </div>

      {data.properties.length > 0 && (
        <Collapsible
          isOpen={isExpanded}
          className={isExpanded ? 'mt-1.5' : 'mt-0'}
        >
          <EntityProperties properties={data.properties} />
        </Collapsible>
      )}
    </div>
  )
}
