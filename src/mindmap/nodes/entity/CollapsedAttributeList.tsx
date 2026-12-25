import type {
  CollapsedAttributeView,
  EntityProperty,
  EntityTypeConfig,
} from '../../../graph/model'
import { getCollapsedAttributeView } from '../../../graph/node-types'

type Props = {
  entity: EntityTypeConfig
  properties: readonly EntityProperty[]
}

export function CollapsedAttributeList({ entity, properties }: Props) {
  // Only adjacent items can share a line. Keep the user's order across styles.
  const groups: { view: CollapsedAttributeView; items: EntityProperty[] }[] = []
  for (const key of entity.collapsedAttributes ?? []) {
    const value = properties
      .find((prop) => prop.key.trim() === key)
      ?.value.trim()
    if (!value) continue
    const view = getCollapsedAttributeView(entity, key)
    const last = groups.at(-1)
    if (last?.view === view) last.items.push({ key, value })
    else groups.push({ view, items: [{ key, value }] })
  }

  if (!groups.length) return null
  return (
    <div className="mt-1 flex flex-col gap-1.5 text-sm">
      {groups.map(({ view, items }) => (
        <dl
          key={items[0].key}
          className={
            view === 'badge'
              ? 'flex flex-wrap gap-1'
              : view === 'stat'
                ? 'grid grid-cols-2 gap-x-2 gap-y-1'
                : 'flex flex-col gap-0.5'
          }
        >
          {items.map(({ key, value }) => {
            switch (view) {
              case 'badge':
                return (
                  <div
                    key={key}
                    className="max-w-full border border-border-strong bg-hover px-1.5 py-0.5 text-xs font-medium"
                  >
                    <dt className="sr-only">{key}</dt>
                    <dd className="truncate" title={value}>
                      {value}
                    </dd>
                  </div>
                )
              case 'stat':
                return (
                  <div key={key} className="min-w-0 only:col-span-2">
                    <dt className="truncate text-xs text-muted" title={key}>
                      {key}
                    </dt>
                    <dd
                      className="truncate text-sm font-normal text-foreground/80 tabular-nums"
                      title={value}
                    >
                      {value}
                    </dd>
                  </div>
                )
              case 'text':
                return (
                  <div key={key}>
                    <dt className="sr-only">{key}</dt>
                    <dd className="wrap-break-word whitespace-pre-wrap text-muted">
                      {value}
                    </dd>
                  </div>
                )
              case 'row':
                return (
                  <div
                    key={key}
                    className="flex items-baseline justify-between gap-2"
                  >
                    <dt
                      className="max-w-2/5 shrink-0 truncate text-muted"
                      title={key}
                    >
                      {key}
                    </dt>
                    <dd className="truncate text-right" title={value}>
                      {value}
                    </dd>
                  </div>
                )
            }
          })}
        </dl>
      ))}
    </div>
  )
}
