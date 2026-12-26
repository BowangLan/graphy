import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, test } from 'vitest'
import type { EntityTypeConfig } from '../../../graph/model'
import { EntityNode } from './EntityNode'

const service: EntityTypeConfig = {
  type: 'entity:service',
  label: 'Service',
  icon: 'code',
  color: 'blue',
  colorMode: 'left',
}

function render(entityType: EntityTypeConfig, isExpanded = false) {
  return renderToStaticMarkup(
    createElement(EntityNode, {
      id: 'auth',
      type: entityType.type,
      entityType,
      data: {
        label: 'Auth Service',
        properties: [
          { key: 'runtime', value: 'Go' },
          { key: ' owner ', value: 'Platform' },
          { key: 'region', value: 'West' },
          { key: 'version', value: '  ' },
        ],
      },
      isEditing: false,
      isExpanded,
      onChange() {},
      onDone() {},
    }),
  )
}

describe('collapsed entity attributes', () => {
  test('shows just the name by default and after clearing the selection', () => {
    for (const entity of [service, { ...service, collapsedAttributes: [] }]) {
      const html = render(entity)
      expect(html).toContain('Auth Service')
      expect(html).not.toContain('<dl')
      expect(html).not.toContain('Platform')
    }
  })

  test('shows selected values in configured order and skips absent or empty values', () => {
    const html = render({
      ...service,
      collapsedAttributes: ['owner', 'version', 'missing', 'runtime'],
    })
    expect(html).toContain('>owner</dt>')
    expect(html).toContain('>Platform</dd>')
    expect(html).toContain('>Go</dd>')
    expect(html.indexOf('Platform')).toBeLessThan(html.indexOf('Go'))
    expect(html).not.toMatch(/version|missing|region|West/)
    expect(
      render({ ...service, collapsedAttributes: ['version'] }),
    ).not.toContain('<dl')
  })

  test('views follow their keys when reordered or hidden', () => {
    const entity: EntityTypeConfig = {
      ...service,
      collapsedAttributeViews: {
        owner: 'text',
        runtime: 'badge',
        region: 'stat',
      },
    }
    const html = render({
      ...entity,
      collapsedAttributes: ['owner', 'runtime', 'region'],
    })
    expect(html).toContain('<dt class="sr-only">runtime</dt>')
    expect(html).toContain('<dt class="sr-only">owner</dt>')
    expect(html).toContain('>Platform</dd>')
    expect(html).toContain('>region</dt>')
    expect(html).toContain('tabular-nums')
    expect(html.indexOf('Platform')).toBeLessThan(html.indexOf('Go'))
    expect(html.indexOf('Go')).toBeLessThan(html.indexOf('West'))

    const changed = render({
      ...entity,
      collapsedAttributes: ['region', 'runtime'],
    })
    expect(changed).not.toContain('Platform')
    expect(changed).toContain('<dt class="sr-only">runtime</dt>')
    expect(changed.indexOf('West')).toBeLessThan(changed.indexOf('Go'))
  })

  test.each(['badge', 'stat'] as const)(
    'only adjacent %s attributes share a layout',
    (view) => {
      const entity = {
        ...service,
        collapsedAttributeViews: { owner: view, region: view },
      }
      const together = render({
        ...entity,
        collapsedAttributes: ['owner', 'region', 'runtime'],
      })
      expect(together.match(/<dl /g)).toHaveLength(2)
      expect(together).toContain(view === 'stat' ? 'grid-cols-2' : 'flex-wrap')
      const separated = render({
        ...entity,
        collapsedAttributes: ['owner', 'runtime', 'region'],
      })
      expect(separated.match(/<dl /g)).toHaveLength(3)
      expect(separated).toContain('>runtime</dt>')
    },
  )

  test('expanded cards still show unselected properties', () => {
    const html = render({ ...service, collapsedAttributes: ['runtime'] }, true)
    expect(html).toContain('West')
    expect(html).toContain('Platform')
  })
})

test('the editor shows connected names without manual inputs for derived values', () => {
  const html = renderToStaticMarkup(
    createElement(EntityNode, {
      id: 'auth',
      type: service.type,
      entityType: service,
      data: {
        label: 'Auth Service',
        properties: [
          { key: 'runtime', value: 'Go' },
          { key: 'Owner', value: 'Platform', derivedValues: ['Platform'] },
        ],
      },
      isEditing: true,
      isExpanded: false,
      onChange() {},
      onDone() {},
    }),
  )
  expect(html).toContain('Owner · Derived')
  expect(html).toContain('>Platform</span>')
  expect(html.match(/aria-label="Property Key"/g)).toHaveLength(1)
  expect(html).not.toContain('value="Platform"')
})

test('editing an empty entity shows declared fields with typed controls', () => {
  const html = renderToStaticMarkup(
    createElement(EntityNode, {
      id: 'new',
      type: service.type,
      entityType: {
        ...service,
        attributes: [
          { key: 'Launch', kind: 'date', required: true },
          { key: 'Cost', kind: 'number' },
          { key: 'Active', kind: 'boolean' },
          { key: 'Stage', kind: 'singleChoice', options: ['Planned', 'Live'] },
          { key: 'Teams', kind: 'multipleChoice', options: ['Ops', 'Support'] },
        ],
      },
      data: { label: 'New', properties: [] },
      isEditing: true,
      isExpanded: false,
      onChange() {},
      onDone() {},
    }),
  )
  expect(html).toContain('Launch *')
  expect(html).toContain('type="date"')
  expect(html).toContain('inputMode="decimal"')
  expect(html).toContain('>False</option>')
  expect(html).toContain('>Planned</option>')
  expect(html.match(/role="checkbox"/g)).toHaveLength(2)
  expect(html).not.toContain('aria-label="Property Key"')
})

test('edit mode keeps empty relationships in order and separates extra properties', () => {
  const html = renderToStaticMarkup(
    createElement(EntityNode, {
      id: 'api',
      type: service.type,
      entityType: {
        ...service,
        attributes: [
          {
            key: 'Owner',
            kind: 'relationship',
            target: 'entity:team',
            direction: 'incoming',
            cardinality: 'single',
            required: true,
          },
          { key: 'Runtime', kind: 'text' },
          { key: 'Port', kind: 'number', required: true },
        ],
      },
      data: {
        label: 'API',
        properties: [
          { key: 'region', value: 'East' },
          { key: 'runtime', value: 'Go' },
        ],
      },
      isEditing: true,
      isExpanded: false,
      onChange() {},
      onDone() {},
    }),
  )
  expect(html).toContain('Connection Required')
  expect(html.indexOf('Owner * · Derived')).toBeLessThan(
    html.indexOf('aria-label="Runtime"'),
  )
  expect(html).toContain('value="Go"')
  expect(html).toContain('Port *')
  expect(html).toContain('>Required</span>')
  expect(html.indexOf('Custom Properties')).toBeGreaterThan(
    html.indexOf('Port *'),
  )
  expect(html.match(/aria-label="Property Key"/g)).toHaveLength(1)
  expect(html).toContain('value="region"')
})
