import { expect, test } from 'vitest'
import { changeAttribute } from '../../graph/attributes'
import { isEntityNode, type MindMapDocument } from '../../graph/model'
import * as ops from '../../graph/operations'
import { createCrmNetworkDocument } from '../../graph/presets/crm-network'
import {
  evaluateQuery,
  findEntityProperty,
  getEditablePropertyStats,
  getEntityProperty,
} from '../../graph/queries'
import { createMindMapStore } from './store'

function setup() {
  const store = createMindMapStore(
    createCrmNetworkDocument(),
    () => undefined,
    () => ({ nodeColor: null, edgeType: 'curve' }),
  )
  const doc = () => store.getState().graph.document
  const node = (id: string, document: MindMapDocument = doc()) => {
    const item = document.nodes.find((n) => n.id === id)!
    if (!isEntityNode(item)) throw new Error('Expected an entity')
    return item
  }
  return { store, run: store.getState().run, doc, node }
}

test('single follows the oldest matching edge and updates on relabel, rename and deletion', () => {
  const { run, node } = setup()
  const company = () => getEntityProperty(node('p-elena'), 'Company')
  expect(company()).toBe('Acme Corp')
  expect(run(ops.connectNodes('p-elena', 'co-northstar', 'WORKS_AT'))).toBe(
    true,
  )
  expect(company()).toBe('Acme Corp')
  run(ops.setEdgeLabel('e-elena-acme', 'ADVISES'))
  expect(company()).toBe('Northstar Labs')
  run(
    ops.setData('co-northstar', {
      ...node('co-northstar').data,
      label: 'New, Inc.',
    }),
  )
  expect(company()).toBe('New, Inc.')
  run(ops.selectNodes(['co-northstar']))
  run(ops.deleteSelection())
  expect(company()).toBe('')
})

test('multiple preserves names with commas and supports individual membership queries', () => {
  const { run, node, doc } = setup()
  run(
    ops.setData('p-elena', { ...node('p-elena').data, label: 'Vance, Elena' }),
  )
  expect(getEntityProperty(node('co-acme'), 'employees')).toBe('2,400')
  expect(
    getEditablePropertyStats(doc(), 'entity:company').map((s) => s.key),
  ).not.toContain('Contacts')
  const contacts = findEntityProperty(node('co-acme'), 'contacts')!
  expect(contacts.derivedValues?.slice(0, 2)).toEqual([
    'Vance, Elena',
    'Marcus Reid',
  ])
  expect(
    evaluateQuery(doc(), 'Contacts="Vance, Elena"').matchedIds.has('co-acme'),
  ).toBe(true)
  expect(
    evaluateQuery(doc(), 'Contacts!="Marcus Reid"').matchedIds.has('co-acme'),
  ).toBe(false)
  expect(evaluateQuery(doc(), 'Contacts=Vance').matchedIds.has('co-acme')).toBe(
    false,
  )
})

test('derived data is never written back during edits, batch changes or type conversions', () => {
  const { store, run, node } = setup()
  const elena = node('p-elena')
  expect(run(ops.setEntityProperty(elena.id, ' company ', 'Fake'))).toBe(false)
  expect(
    run(ops.batchSetProperty(['co-acme', elena.id], 'Company', 'Fake')),
  ).toBe(false)
  run(ops.setData(elena.id, { ...elena.data, label: 'Ella' }))
  const source = node(elena.id, store.getState().sourceDocument)
  expect(getEntityProperty(source, 'Company')).toBeUndefined()
  expect(getEntityProperty(source, 'role')).toBe('VP Engineering')
  run(ops.setNodeType(elena.id, 'entity:deal'))
  expect(getEntityProperty(node(elena.id), 'Company')).toBeUndefined()
  expect(getEntityProperty(node('co-acme'), 'Contacts')).not.toContain('Ella')
})

test('renames migrate card settings and deleting the referenced type cleans up the rule', () => {
  const { doc, run, node } = setup()
  const person = () =>
    doc().entityTypes!.find((t) => t.type === 'entity:person')!
  const rule = person().attributes!.find(
    (field) => field.kind === 'relationship',
  )!
  const updated = changeAttribute(
    {
      ...person(),
      defaultGroupBy: 'Company',
      collapsedAttributes: ['role', 'Company'],
      collapsedAttributeViews: { Company: 'badge' },
    },
    'Company',
    { ...rule, key: 'Employer', relationship: undefined },
  )
  run(ops.setAppearance('p-elena', { color: 'pink' }))
  run(ops.updateEntityType(person().type, updated))
  expect(node('p-elena').appearance.color).toBe('pink')
  expect(person().defaultGroupBy).toBe('Employer')
  expect(person().collapsedAttributeViews).toEqual({ Employer: 'badge' })
  expect(getEntityProperty(node('p-elena'), 'Employer')).toBe('Acme Corp')
  run(ops.removeEntityType('entity:company'))
  expect(
    person().attributes?.some((field) => field.kind === 'relationship'),
  ).toBe(false)
  expect(person().collapsedAttributes).toEqual(['role'])
  expect(person().defaultGroupBy).toBeNull()
  expect(getEntityProperty(node('p-elena'), 'Employer')).toBeUndefined()
})

test('movement preserves projected data and untouched nodes', () => {
  const { run, node } = setup()
  const person = node('p-elena')
  const company = node('co-acme')
  run(ops.moveNode(person.id, 23, 45))
  expect(node(person.id).data).toBe(person.data)
  expect(node(company.id)).toBe(company)
})

test('a new rule without a relationship filter includes unlabeled connections', () => {
  const { run, node, doc } = setup()
  const person = doc().entityTypes!.find((t) => t.type === 'entity:person')!
  run(
    ops.updateEntityType(
      person.type,
      changeAttribute(person, undefined, {
        kind: 'relationship',
        key: 'Companies',
        direction: 'outgoing',
        target: 'entity:company',
        cardinality: 'multiple',
      }),
    ),
  )
  run(ops.connectNodes('p-elena', 'co-northstar'))
  const companies = () => findEntityProperty(node('p-elena'), 'Companies')
  expect(companies()?.derivedValues).toEqual(['Acme Corp', 'Northstar Labs'])
  run(ops.setData('co-acme', { ...node('co-acme').data, label: '  ' }))
  expect(companies()?.derivedValues).toEqual(['Northstar Labs'])
  expect(getEntityProperty(node('p-elena'), 'Company')).toBe('')
  const current = doc().entityTypes!.find((t) => t.type === person.type)!
  run(ops.updateEntityType(person.type, changeAttribute(current, 'Companies')))
  expect(companies()).toBeUndefined()
  expect(
    doc().edges.some(
      (edge) =>
        edge.from.nodeId === 'p-elena' && edge.to.nodeId === 'co-northstar',
    ),
  ).toBe(true)
})
