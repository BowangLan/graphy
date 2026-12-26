import {
  MenuContent,
  MenuItem,
  MenuRadioGroup,
  MenuRadioItem,
  MenuSeparator,
  MenuSub,
  MenuSubTrigger,
} from '../../components/ui/menu'
import type { EntityTypeConfig, NodeType } from '../../graph/model'
import { Icon } from '../../icons/Icon'
import { getNodeColor } from '../appearance/colors'

type Props = {
  currentType: NodeType | null
  entityTypes: readonly EntityTypeConfig[]
  onSelectType: (type: NodeType) => void
  onOpenTypes: () => void
}

/** Submenu for converting a node (or selection) to Text or any configured Entity Type. */
export function ChangeTypeSubmenu({
  currentType,
  entityTypes,
  onSelectType,
  onOpenTypes,
}: Props) {
  return (
    <MenuSub>
      <MenuSubTrigger>Change Type</MenuSubTrigger>
      <MenuContent side="right" align="start" sideOffset={2} className="min-w-48">
        <MenuRadioGroup
          value={currentType ?? ''}
          onValueChange={(value) => onSelectType(value as NodeType)}
        >
          <MenuRadioItem value="text">
            <span className="flex items-center gap-2">
              <span className="text-muted">
                <Icon name="text" />
              </span>
              <span>Text</span>
            </span>
          </MenuRadioItem>
          {entityTypes.length > 0 && <MenuSeparator />}
          {entityTypes.map((entity) => (
            <MenuRadioItem key={entity.type} value={entity.type}>
              <span className="flex items-center gap-2">
                <span
                  style={{
                    color: getNodeColor({
                      color: entity.color,
                      colorMode: entity.colorMode,
                    }),
                  }}
                >
                  <Icon name={entity.icon} />
                </span>
                <span className="truncate">{entity.label}</span>
              </span>
            </MenuRadioItem>
          ))}
        </MenuRadioGroup>
        <MenuSeparator />
        <MenuItem onClick={onOpenTypes}>Manage Entity Types…</MenuItem>
      </MenuContent>
    </MenuSub>
  )
}
