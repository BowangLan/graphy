import type { ComponentProps } from 'react'
import { cn } from './cn'

export function Card({ className, ...props }: ComponentProps<'div'>) {
  return (
    <div
      className={cn('border border-border bg-surface p-3', className)}
      {...props}
    />
  )
}
