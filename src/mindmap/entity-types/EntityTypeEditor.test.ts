import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { expect, test } from 'vitest'
import { createSystemArchitectureDocument } from '../../graph/presets/system-architecture'
import { createMindMapStore, MindMapStoreContext } from '../state/store'
import { EntityTypeEditor } from './EntityTypeEditor'

test('the type editor summarizes settings and keeps detailed controls in secondary panels', () => {
  const doc = createSystemArchitectureDocument()
  const service = doc.entityTypes!.find(
    (type) => type.type === 'entity:service',
  )!
  service.collapsedAttributes = ['runtime', 'replicas']
  service.defaultGroupBy = 'runtime'
  const store = createMindMapStore(
    doc,
    () => undefined,
    () => ({
      nodeColor: null,
      edgeType: 'curve',
    }),
  )
  const html = renderToStaticMarkup(
    createElement(
      MindMapStoreContext.Provider,
      { value: store },
      createElement(EntityTypeEditor, { entity: service, onRemoved() {} }),
    ),
  )
  expect(html).toContain('Appearance')
  expect(html).toContain('Collapsed Attributes')
  expect(html).toContain('2 Selected')
  expect(html).toContain('Graph View')
  expect(html).toContain('List · runtime')
  expect(html).toContain('Default Grouping')
  expect(html).not.toMatch(
    /Color Mode|Show on Graph|role="checkbox"|role="radio"/,
  )
})
