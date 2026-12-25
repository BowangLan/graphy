import { Kbd } from '../../components/ui/kbd'
import type { ShortcutGroup } from './shortcuts'

export function ShortcutSection({ group }: { group: ShortcutGroup }) {
  return (
    <section>
      <h3 className="mb-1.5 text-sm font-medium text-muted">{group.title}</h3>
      <dl>
        {group.shortcuts.map(({ action, keys }) => (
          <div
            key={action}
            className="flex min-h-7 items-center justify-between gap-3 border-t border-border py-1"
          >
            <dt>{action}</dt>
            <dd className="flex shrink-0 gap-1">
              {keys.map((key) => (
                <Kbd key={key}>{key}</Kbd>
              ))}
            </dd>
          </div>
        ))}
      </dl>
    </section>
  )
}
