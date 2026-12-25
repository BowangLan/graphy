import { memo, useCallback, type ReactNode } from 'react'
import type { CanvasItem, RegisterElement } from './types'

type Props<Item extends CanvasItem> = {
  item: Item
  renderItem: (item: Item) => ReactNode
  registerElement: RegisterElement
}

function CanvasItemViewBase<Item extends CanvasItem>({
  item,
  renderItem,
  registerElement,
}: Props<Item>) {
  const { id } = item
  const ref = useCallback(
    (element: HTMLElement | null) =>
      element ? registerElement(id, element) : undefined,
    [id, registerElement],
  )

  return (
    <div
      ref={ref}
      drawable=""
      data-item-id={id}
      className="pointer-events-none w-max"
    >
      {renderItem(item)}
    </div>
  )
}

/** One item's element. The cast keeps the type parameter, which memo drops. */
export const CanvasItemView = memo(
  CanvasItemViewBase,
) as typeof CanvasItemViewBase
