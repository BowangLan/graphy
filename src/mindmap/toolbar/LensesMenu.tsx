import { ToolbarButton } from './ToolbarButton'
import { memo, useState } from 'react'
import { UiIcon } from '../../components/ui/icons'
import { Menu, MenuContent, MenuTrigger } from '../../components/ui/menu'
import { LensMenuItems } from '../controls/LensMenuItems'
import { LENS_LABELS } from '../explore/explore-helpers'
import { useReturnFocus } from '../hooks/use-return-focus'
import { useExploreStore } from '../state/explore'
import { useEntityTypes, useGraph } from '../state/store'

/** Toolbar menu for activating structural topology lenses with live match counts. */
export const LensesMenu = memo(function LensesMenu() {
  const hasEdges = useGraph((graph) => graph.document.edges.length > 0)
  const entityTypes = useEntityTypes()
  const activeLens = useExploreStore((state) => state.activeLens)
  const [isOpen, setIsOpen] = useState(false)
  const finalFocus = useReturnFocus(isOpen)

  if (!hasEdges && entityTypes.length === 0) return null

  return (
    <Menu open={isOpen} onOpenChange={setIsOpen}>
      <MenuTrigger render={<ToolbarButton active={activeLens !== null} />}>
        <UiIcon width="13" height="13">
          <circle cx="8" cy="8" r="5.5" />
          <circle cx="8" cy="8" r="1.5" fill="currentColor" stroke="none" />
        </UiIcon>
        <span>{activeLens ? LENS_LABELS[activeLens] : 'Lenses'}</span>
      </MenuTrigger>
      <MenuContent finalFocus={finalFocus} className="min-w-56">
        <LensMenuItems offLabel="Off" />
      </MenuContent>
    </Menu>
  )
})
