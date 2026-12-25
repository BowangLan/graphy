import { useState } from 'react'
import { createFileRoute } from '@tanstack/react-router'
import { InfiniteCanvas, type CanvasItem } from '../canvas/InfiniteCanvas'

export const Route = createFileRoute('/')({
  component: Home,
})

function Home() {
  const [items, setItems] = useState<CanvasItem[]>([])

  return (
    <InfiniteCanvas
      items={items}
      onItemMove={(id, x, y) =>
        setItems((prev) =>
          prev.map((item) => (item.id === id ? { ...item, x, y } : item)),
        )
      }
    />
  )
}
