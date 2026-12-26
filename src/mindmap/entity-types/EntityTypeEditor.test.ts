import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { expect, test } from 'vitest'
import { createSystemArchitectureDocument } from '../../graph/presets/system-architecture'
import { createMindMapStore, MindMapStoreContext } from '../state/store'
import { CollapsedAttributes } from './CollapsedAttributes'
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
  expect(html).toContain('Derived Attributes')
  expect(html).toContain('Collapsed Attributes')
  expect(html).toContain('2 Selected')
  expect(html).toContain('Graph View')
  expect(html).toContain('List · runtime')
  expect(html).toContain('Default Grouping')
  expect(html).not.toMatch(
    /Color Mode|Show on Graph|role="checkbox"|role="radio"/,
  )
})

test('selected attributes appear in card order with view and move controls', () => {
  const doc = createSystemArchitectureDocument()
  const service = doc.entityTypes!.find(
    (type) => type.type === 'entity:service',
  )!
  service.collapsedAttributes = ['runtime', 'replicas']
  service.collapsedAttributeViews = { runtime: 'badge' }
  const store = createMindMapStore(
    doc,
    () => undefined,
    () => ({ nodeColor: null, edgeType: 'curve' }),
  )
  const html = renderToStaticMarkup(
    createElement(
      MindMapStoreContext.Provider,
      { value: store },
      createElement(CollapsedAttributes, { entity: service }),
    ),
  )
  expect(html).toContain('View for runtime')
  expect(html).toContain('View for replicas')
  expect(html).toContain('>Badge<')
  expect(html).toContain('>Row<')
  expect(html).toContain('Move runtime Down')
  expect(html).toContain('Move replicas Up')
  expect(html.indexOf('Move runtime Down')).toBeLessThan(
    html.indexOf('Move replicas Up'),
  )
  expect(html).not.toContain('View for carriers')
})
