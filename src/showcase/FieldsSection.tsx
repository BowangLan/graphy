import { useState } from 'react'
import { Field } from '../components/ui/field'
import { Input } from '../components/ui/input'
import { Select } from '../components/ui/select'
import { Textarea } from '../components/ui/textarea'
import { Section } from './Section'

const FONTS = [
  { value: 'sans', label: 'Sans' },
  { value: 'mono', label: 'Mono' },
  { value: 'serif', label: 'Serif', disabled: true },
] as const

export function FieldsSection() {
  const [font, setFont] = useState<(typeof FONTS)[number]['value'] | null>(null)

  return (
    <Section title="Fields">
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Name" description="Shown to everyone.">
          <Input placeholder="Untitled" />
        </Field>
        <Field label="Email" error="Enter a valid email.">
          <Input defaultValue="hello@" />
        </Field>
        <Field label="Font">
          <Select options={FONTS} value={font} onValueChange={setFont} />
        </Field>
        <Field label="Locked" disabled>
          <Input defaultValue="Can’t edit" />
        </Field>
        <Field label="Notes" className="sm:col-span-2">
          <Textarea placeholder="Write something…" />
        </Field>
      </div>
    </Section>
  )
}
