import { useMemo } from 'react'
import { MenuItem, MenuRadioGroup, MenuRadioItem, MenuSeparator } from '../../components/ui/menu'
import { getTopologyLensMatches, type TopologyLensId } from '../../graph/queries'
import { LENS_LABELS } from '../explore/explore-helpers'
import { useExploreStore } from '../state/explore'
import { useGraph } from '../state/store'
import { choices } from './options'

const lenses = choices(LENS_LABELS)

/** Mounted inside the popup so closed menus never compute topology matches. */
export function LensMenuItems({ offLabel = 'Turn Off Lens' }: { offLabel?: string }) {
  const document = useGraph((graph) => graph.document)
  const active = useExploreStore((state) => state.activeLens)
  const setLens = useExploreStore.getState().setActiveLens
  const options = useMemo(
    () =>
      lenses.map((option) => ({
        ...option,
        count: getTopologyLensMatches(document, option.value).nodeIds.size,
      })),
    [document],
  )

  return (
    <>
      <MenuRadioGroup<TopologyLensId | null>
        value={active}
        onValueChange={(id) => setLens(id === active ? null : id)}
      >
        {options.map(({ value, label, count }) => (
          <MenuRadioItem key={value} value={value}>
            <span className="flex items-center justify-between gap-3">
              <span>{label}</span>
              <span className="text-xs text-muted tabular-nums">{count}</span>
            </span>
          </MenuRadioItem>
        ))}
      </MenuRadioGroup>
      <MenuSeparator />
      <MenuItem disabled={!active} onClick={() => setLens(null)}>
        {offLabel}
      </MenuItem>
    </>
  )
}
