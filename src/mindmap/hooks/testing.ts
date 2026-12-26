import React, { act, createElement } from 'react'
import { createRoot } from 'react-dom/client'
import { renderToStaticMarkup } from 'react-dom/server'
import { onTestFinished, vi } from 'vitest'
import type { MindMapDocument } from '../../graph/model'
import { createMindMapStore, MindMapStoreContext } from '../state/store'

export const createTestStore = (document: MindMapDocument) =>
  createMindMapStore(
    document,
    () => undefined,
    () => ({ nodeColor: null, edgeType: 'curve' }),
  )

/**
 * Renders a hook once, without a DOM, and returns its result. Effects don't
 * run. Server rendering would read each store's initial state, so this makes it
 * read the current one.
 */
export function renderHookOnce<Result>(
  store: ReturnType<typeof createTestStore>,
  useHook: () => Result,
): Result {
  const spy = vi
    .spyOn(React, 'useSyncExternalStore')
    .mockImplementation((_subscribe, getSnapshot) => getSnapshot())
  let result: { current: Result } | undefined
  function Probe() {
    result = { current: useHook() }
    return null
  }
  try {
    renderToStaticMarkup(
      createElement(MindMapStoreContext, { value: store }, createElement(Probe)),
    )
  } finally {
    spy.mockRestore()
  }
  if (!result) throw new Error('The hook did not render')
  return result.current
}

/**
 * Mounts a hook with React itself, so effects run and state updates render
 * again. The hook renders nothing, so stand-ins are enough for the DOM.
 * Animation frames run when `flushFrames` is called.
 */
export function mountHook<Result>(
  store: ReturnType<typeof createTestStore>,
  useHook: () => Result,
) {
  const target = { addEventListener() {}, removeEventListener() {} }
  const document = { ...target, nodeType: 9, activeElement: null }
  const container = {
    ...target,
    nodeType: 1,
    nodeName: 'DIV',
    tagName: 'DIV',
    namespaceURI: 'http://www.w3.org/1999/xhtml',
    ownerDocument: document,
    textContent: '',
  }
  let frames = new Map<number, () => void>()
  let frameId = 0
  vi.stubGlobal('document', document)
  vi.stubGlobal('window', {
    ...target,
    document,
    HTMLIFrameElement: class {},
    matchMedia: () => ({ ...target, matches: false }),
  })
  vi.stubGlobal('requestAnimationFrame', (callback: () => void) => {
    frames.set(++frameId, callback)
    return frameId
  })
  vi.stubGlobal('cancelAnimationFrame', (id: number) => frames.delete(id))
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true)

  const result = {} as { current: Result }
  function Probe() {
    const value = useHook()
    React.useLayoutEffect(() => {
      result.current = value
    })
    return null
  }
  const root = createRoot(container as unknown as HTMLElement)
  act(() =>
    root.render(
      createElement(MindMapStoreContext, { value: store }, createElement(Probe)),
    ),
  )
  onTestFinished(() => {
    act(() => root.unmount())
    vi.unstubAllGlobals()
  })
  return {
    result,
    flushFrames: () =>
      act(() => {
        const pending = frames
        frames = new Map()
        for (const callback of pending.values()) callback()
      }),
  }
}
