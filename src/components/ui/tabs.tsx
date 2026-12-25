import type { ComponentProps } from 'react'
import { Tabs as Base } from '@base-ui/react/tabs'
import { cn } from './cn'

type WithClassName<T> = Omit<T, 'className'> & { className?: string }

export const Tabs = Base.Root

export function TabsList({
  className,
  ...props
}: WithClassName<ComponentProps<typeof Base.List>>) {
  return (
    <Base.List
      className={cn('flex gap-4 border-b border-border', className)}
      {...props}
    />
  )
}

export function Tab({
  className,
  ...props
}: WithClassName<ComponentProps<typeof Base.Tab>>) {
  return (
    <Base.Tab
      className={cn(
        '-mb-px h-10 border-b border-transparent px-1 text-sm text-muted transition-colors select-none hover:text-foreground data-active:border-foreground data-active:text-foreground data-disabled:pointer-events-none data-disabled:opacity-50',
        className,
      )}
      {...props}
    />
  )
}

export function TabPanel({
  className,
  ...props
}: WithClassName<ComponentProps<typeof Base.Panel>>) {
  return <Base.Panel className={cn('pt-4', className)} {...props} />
}
