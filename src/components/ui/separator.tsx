import { Separator as Base } from '@base-ui/react/separator'
import { cn } from './cn'

type Props = { orientation?: 'horizontal' | 'vertical'; className?: string }

export function Separator({ orientation = 'horizontal', className }: Props) {
  return (
    <Base
      orientation={orientation}
      className={cn(
        'shrink-0 bg-border',
        orientation === 'horizontal' ? 'h-px w-full' : 'w-px self-stretch',
        className,
      )}
    />
  )
}
