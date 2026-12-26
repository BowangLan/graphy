import { expect, test } from 'vitest'
import {
  formatChoices,
  getAttributes,
  parseChoices,
  valueError,
} from './attributes'
import type { EntityAttribute, EntityTypeConfig } from './model'
import * as ops from './operations'
import { GRAPH_PRESETS } from './presets'
import { entityNode } from './presets/builders'
import { createCrmNetworkDocument } from './presets/crm-network'
import {
  computeHygieneReport,
  evaluateQuery,
  getEntityProperty,
  getTypePropertyStats,
} from './queries'
import { makeTestGraph } from './testing'

function setup(attributes: EntityAttribute[] = []) {
  const type: EntityTypeConfig = {
    type: 'entity:person',
    label: 'Person',
    colorMode: 'none',
    icon: 'person',
    color: 'blue',
    attributes,
  }
  const person = entityNode('a', type.type, 0, 0, 'Ada', [], [type])
  return makeTestGraph({ entityTypes: [type], nodes: [person] })
}

test('all preset fields are optional, including sparse fields and relationships', () => {
  for (const preset of GRAPH_PRESETS) {
    const doc = preset.createDocument()
    for (const type of doc.entityTypes!) {
      expect(getAttributes(type).some((field) => field.required)).toBe(false)
    }
    const report = computeHygieneReport(doc)
    expect(report.missingProperties).toEqual([])
    expect(report.invalidProperties).toEqual([])
  }
})

test('only explicitly required fields are missing, even for a single node and zero coverage', () => {
  const graph = setup([
    { key: 'Age', kind: 'number', required: true },
    { key: 'Active', kind: 'boolean', required: true },
    { key: 'Notes', kind: 'text' },
  ])
  const report = () => computeHygieneReport(graph.state.document)
  expect(report().missingProperties[0].missingKeys).toEqual(['Age', 'Active'])
  expect(
    getTypePropertyStats(graph.state.document, 'entity:person'),
  ).toContainEqual(
    expect.objectContaining({
      key: 'Age',
      count: 0,
      isNumeric: true,
      isCurrency: false,
    }),
  )
  graph.run(
    ops.setEntityProperty('a', 'age', '0'),
    ops.setEntityProperty('a', 'Active', 'false'),
  )
  expect(report().missingProperties).toEqual([])
  graph.run(ops.setEntityProperty('a', 'Age', '   '))
  expect(report().missingProperties[0].missingKeys).toEqual(['Age'])
})

test('required relationships track actual links in a source document', () => {
  const doc = createCrmNetworkDocument()
  const person = doc.entityTypes!.find((t) => t.type === 'entity:person')!
  person.attributes = person.attributes!.map((f) =>
    f.kind === 'relationship' ? { ...f, required: true } : f,
  )
  expect(computeHygieneReport(doc).missingProperties).toEqual([])
  doc.edges = doc.edges.filter((e) => e.id !== 'e-elena-acme')
  expect(computeHygieneReport(doc).missingProperties).toEqual([
    { nodeId: 'p-elena', entityType: person.type, missingKeys: ['Company'] },
  ])
})

test('promoting, renaming and removing a manual field preserves its data', () => {
  const graph = setup()
  const type = 'entity:person'
  graph.run(
    ops.setEntityProperty('a', 'status', 'Old'),
    ops.editAttribute(type, undefined, {
      key: 'Status',
      kind: 'singleChoice',
      options: ['New'],
    }),
  )
  expect(
    computeHygieneReport(graph.state.document).invalidProperties[0].invalidKeys,
  ).toEqual(['Status'])
  graph.run(
    ops.editAttribute(type, 'Status', {
      key: 'Stage',
      kind: 'singleChoice',
      options: ['New', 'Old'],
    }),
  )
  expect(getEntityProperty(graph.node('a'), 'Status')).toBeUndefined()
  expect(getEntityProperty(graph.node('a'), 'Stage')).toBe('Old')
  expect(computeHygieneReport(graph.state.document).invalidProperties).toEqual(
    [],
  )
  graph.run(ops.editAttribute(type, 'Stage'))
  expect(getEntityProperty(graph.node('a'), 'Stage')).toBe('Old')
  expect(graph.state.document.entityTypes![0].attributes).toEqual([])
})

test('schema rejects name collisions and empty or duplicate enums', () => {
  const graph = setup([{ key: 'Stage', kind: 'text' }])
  const state = graph.state
  for (const options of [[], [' '], ['A', 'a']]) {
    graph.run(
      ops.editAttribute('entity:person', undefined, {
        key: 'Tags',
        kind: 'multipleChoice',
        options,
      }),
    )
  }
  graph.run(
    ops.editAttribute('entity:person', undefined, {
      key: 'stage',
      kind: 'number',
    }),
  )
  expect(graph.state).toBe(state)
})

test('single and multiple choices validate writes, preserve commas, and support membership queries', () => {
  const options = ['One', 'A, B', 'Say "Yes"']
  const graph = setup([
    { key: 'Tags', kind: 'multipleChoice', options },
    { key: 'Stage', kind: 'singleChoice', options },
  ])
  const value = formatChoices(options)
  expect(parseChoices(value)).toEqual(options)
  graph.run(
    ops.setEntityProperty('a', 'Tags', value),
    ops.setEntityProperty('a', 'Stage', value),
  )
  expect(getEntityProperty(graph.node('a'), 'Stage')).toBeUndefined()
  expect(
    evaluateQuery(graph.state.document, 'Tags="A, B"').matchedIds.has('a'),
  ).toBe(true)
  graph.run(ops.batchSetProperty(['a'], 'Tags', 'Unknown'))
  expect(getEntityProperty(graph.node('a'), 'Tags')).toBe(value)
})

test('date, boolean and numeric fields validate populated values', () => {
  expect(valueError({ key: 'Date', kind: 'date' }, '2023-02-29')).toBeTruthy()
  expect(
    valueError({ key: 'Date', kind: 'date' }, '2024-02-29'),
  ).toBeUndefined()
  expect(valueError({ key: 'Active', kind: 'boolean' }, 'maybe')).toBeTruthy()
  expect(
    valueError({ key: 'Age', kind: 'number' }, 'not a number'),
  ).toBeTruthy()
})

test('older relationship rules survive adding a manual attribute', () => {
  const doc = createCrmNetworkDocument()
  const person = doc.entityTypes!.find((t) => t.type === 'entity:person')!
  delete person.attributes
  person.derivedAttributes = [
    {
      key: 'Company',
      target: 'entity:company',
      cardinality: 'single',
      direction: 'outgoing',
    },
  ]
  const graph = makeTestGraph(doc)
  graph.run(
    ops.editAttribute(person.type, undefined, { key: 'Email', kind: 'text' }),
  )
  const updated = graph.state.document.entityTypes!.find(
    (t) => t.type === person.type,
  )!
  expect(updated.attributes?.map((f) => f.kind)).toEqual([
    'relationship',
    'text',
  ])
  expect(updated.derivedAttributes).toBeUndefined()
  const state = graph.state
  graph.run(ops.setEntityProperty('p-elena', 'Company', 'Manual'))
  expect(graph.state).toBe(state)
})
