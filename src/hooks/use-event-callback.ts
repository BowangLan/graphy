import { useCallback, useInsertionEffect, useRef } from 'react'

/**
 * Returns a function that never changes identity but always runs the latest
 * `callback`, so memoized children don't re-render for it. Only for event
 * handlers: calling it while rendering would run an outdated callback.
 */
export function useEventCallback<Args extends unknown[], Result>(
  callback: (...args: Args) => Result,
): (...args: Args) => Result {
  const ref = useRef(callback)

  useInsertionEffect(() => {
    ref.current = callback
  })

  return useCallback((...args: Args) => ref.current(...args), [])
}
