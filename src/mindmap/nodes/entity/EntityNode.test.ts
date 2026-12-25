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

  test('expanded cards still show unselected properties', () => {
    const html = render({ ...service, collapsedAttributes: ['runtime'] }, true)
    expect(html).toContain('West')
    expect(html).toContain('Platform')
  })
})
