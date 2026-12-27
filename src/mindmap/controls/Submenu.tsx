import type { ReactNode } from 'react'
import { MenuContent, MenuSub, MenuSubTrigger, MenuRadioGroup, MenuRadioItem } from '../../components/ui/menu'

type Props = { label: string; className?: string; disabled?: boolean; sideOffset?: number; children: ReactNode }

export function Submenu({ label, className = 'min-w-44', disabled, sideOffset = 2, children }: Props) {
  return (
    <MenuSub>
      <MenuSubTrigger disabled={disabled}>{label}</MenuSubTrigger>
      <MenuContent side="right" align="start" sideOffset={sideOffset} className={className}>
        {children}
      </MenuContent>
    </MenuSub>
  )
}

type RadioProps<T extends string> = Omit<Props, 'children'> & {
  options: readonly { value: T; label: string }[]
  value: T
  onValueChange: (value: T) => void
}

export function RadioSubmenu<T extends string>({ options, value, onValueChange, ...props }: RadioProps<T>) {
  return (
    <Submenu {...props}>
      <MenuRadioGroup value={value} onValueChange={onValueChange}>
        {options.map((option) => (
          <MenuRadioItem key={option.value} value={option.value}>
            {option.label}
          </MenuRadioItem>
        ))}
      </MenuRadioGroup>
    </Submenu>
  )
}
