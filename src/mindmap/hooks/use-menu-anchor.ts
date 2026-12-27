import { useEffect, useMemo } from 'react'
import type { Point, Rect } from '../../geometry'
import { useReturnFocus } from './use-return-focus'

/** Canvas menus close when their fixed anchor would go out of sync with the map. */
export function useMenuAnchor(rect: Rect | Point | undefined, onClose: () => void) {
  const open = !!rect
  const finalFocus = useReturnFocus(open)
  useEffect(() => {
    if (!open) return
    const dismiss = () => onClose()
    window.addEventListener('wheel', dismiss, { passive: true })
    window.addEventListener('resize', dismiss)
    return () => {
      window.removeEventListener('wheel', dismiss)
      window.removeEventListener('resize', dismiss)
    }
  }, [open, onClose])
  const virtualAnchor = useMemo(() => rect && { getBoundingClientRect: () => DOMRect.fromRect(rect) }, [rect])
  return { finalFocus, virtualAnchor }
}
