import { useState, type ReactNode } from 'react'
import { createFileRoute } from '@tanstack/react-router'
import { Button } from '../components/ui/button'
import { Card } from '../components/ui/card'
import { ChoiceGroup } from '../components/ui/choice-group'
import { Checkbox } from '../components/ui/checkbox'
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogTrigger,
} from '../components/ui/dialog'
import { Field } from '../components/ui/field'
import { PlusIcon } from '../components/ui/icons'
import { Kbd } from '../components/ui/kbd'
import { Input, Textarea } from '../components/ui/input'
import {
  Menu,
  MenuContent,
  MenuItem,
  MenuSeparator,
  MenuTrigger,
} from '../components/ui/menu'
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from '../components/ui/popover'
import { RadioGroup } from '../components/ui/radio-group'
import { Select } from '../components/ui/select'
import { Separator } from '../components/ui/separator'
import {
  Sheet,
  SheetClose,
  SheetContent,
  SheetTrigger,
} from '../components/ui/sheet'
import { Slider } from '../components/ui/slider'
import { Switch } from '../components/ui/switch'
import { Tab, TabPanel, Tabs, TabsList } from '../components/ui/tabs'
import { Tooltip } from '../components/ui/tooltip'

export const Route = createFileRoute('/components')({
  component: Components,
})

const FONTS = [
  { value: 'sans', label: 'Sans' },
  { value: 'mono', label: 'Mono' },
  { value: 'serif', label: 'Serif', disabled: true },
] as const

const SIDES = ['left', 'right', 'top', 'bottom'] as const

function Components() {
  const [align, setAlign] = useState<'left' | 'right'>('left')
  const [font, setFont] = useState<(typeof FONTS)[number]['value'] | null>(null)

  return (
    <main className="mx-auto flex max-w-3xl flex-col gap-10 p-6 py-12">
      <h1 className="text-2xl font-semibold">Components</h1>

      <Section title="Button">
        <Row>
          <Button variant="primary">Primary</Button>
          <Button>Secondary</Button>
          <Button variant="ghost">Ghost</Button>
          <Button variant="danger">Danger</Button>
          <Button disabled>Disabled</Button>
          <Button size="small">Small</Button>
          <Tooltip label="Add">
            <Button size="icon" aria-label="Add">
              <PlusIcon />
            </Button>
          </Tooltip>
        </Row>
      </Section>

      <Section title="Fields">
        <div className="grid gap-6 sm:grid-cols-2">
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

      <Section title="Toggles and slider">
        <div className="grid gap-6 sm:grid-cols-2">
          <div className="flex flex-col gap-4">
            <Checkbox label="Snap to grid" defaultChecked />
            <Checkbox label="Some selected" indeterminate />
            <Checkbox label="Unavailable" disabled />
            <Switch label="Show grid" defaultChecked />
          </div>
          <RadioGroup
            label="Direction"
            defaultValue="horizontal"
            options={[
              { value: 'horizontal', label: 'Horizontal' },
              { value: 'vertical', label: 'Vertical' },
            ]}
          />
          <Slider label="Opacity" defaultValue={60} className="sm:col-span-2" />
          <ChoiceGroup
            label="Align"
            options={[
              { value: 'left', label: 'Left' },
              { value: 'right', label: 'Right' },
            ]}
            value={align}
            onValueChange={setAlign}
            className="grid grid-cols-2"
            optionClassName="border-border data-checked:border-foreground"
          />
        </div>
      </Section>

      <Section title="Overlays">
        <Row>
          <Dialog>
            <DialogTrigger render={<Button />}>Dialog</DialogTrigger>
            <DialogContent
              title="Rename graph"
              description="You can change this at any time."
              footer={
                <>
                  <DialogClose render={<Button />}>Cancel</DialogClose>
                  <DialogClose render={<Button variant="primary" />}>
                    Save
                  </DialogClose>
                </>
              }
            >
              <Field label="Graph name">
                <Input defaultValue="Untitled" />
              </Field>
            </DialogContent>
          </Dialog>

          <Menu>
            <MenuTrigger render={<Button />}>Menu</MenuTrigger>
            <MenuContent>
              <MenuItem shortcut="⌘D">Duplicate</MenuItem>
              <MenuItem disabled>Paste</MenuItem>
              <MenuSeparator />
              <MenuItem variant="danger">Delete</MenuItem>
            </MenuContent>
          </Menu>

          <Popover>
            <PopoverTrigger render={<Button />}>Popover</PopoverTrigger>
            <PopoverContent title="Grid">
              <Slider label="Spacing" defaultValue={24} />
            </PopoverContent>
          </Popover>
        </Row>
        <Row>
          {SIDES.map((side) => (
            <Sheet key={side}>
              <SheetTrigger render={<Button />}>Sheet {side}</SheetTrigger>
              <SheetContent
                side={side}
                title="Settings"
                description="Applies to this graph."
                footer={
                  <SheetClose render={<Button variant="primary" />}>
                    Done
                  </SheetClose>
                }
              >
                <Switch label="Show grid" defaultChecked />
              </SheetContent>
            </Sheet>
          ))}
        </Row>
      </Section>

      <Section title="Layout">
        <Tabs defaultValue="card">
          <TabsList>
            <Tab value="card">Card</Tab>
            <Tab value="separator">Separator</Tab>
            <Tab value="kbd">Kbd</Tab>
          </TabsList>
          <TabPanel value="card">
            <Card className="text-sm text-muted">A bordered surface.</Card>
          </TabPanel>
          <TabPanel value="separator">
            <div className="flex h-5 items-center gap-4 text-sm text-muted">
              Left <Separator orientation="vertical" /> Right
            </div>
          </TabPanel>
          <TabPanel value="kbd">
            <div className="flex gap-1">
              <Kbd>Shift</Kbd>
              <Kbd>Enter</Kbd>
            </div>
          </TabPanel>
        </Tabs>
      </Section>
    </main>
  )
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="flex flex-col gap-4">
      <h2 className="text-sm font-medium text-muted">{title}</h2>
      {children}
    </section>
  )
}

function Row({ children }: { children: ReactNode }) {
  return <div className="flex flex-wrap items-center gap-2">{children}</div>
}
