import type { ReactNode } from 'react'
import { MenuContent, MenuSub, MenuSubTrigger } from '../../components/ui/menu'

type Props = { label: string; className?: string; disabled?: boolean; children: ReactNode }

export function Submenu({ label, className = 'min-w-44', disabled, children }: Props) {
  return (
    <MenuSub>
      <MenuSubTrigger disabled={disabled}>{label}</MenuSubTrigger>
      <MenuContent side="right" align="start" sideOffset={2} className={className}>
        {children}
      </MenuContent>
    </MenuSub>
  )
}
