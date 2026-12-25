import { Button } from '../components/ui/button'
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogTrigger,
} from '../components/ui/dialog'
import { Field } from '../components/ui/field'
import { Input } from '../components/ui/input'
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
import {
  Sheet,
  SheetClose,
  SheetContent,
  SheetTrigger,
} from '../components/ui/sheet'
import { Slider } from '../components/ui/slider'
import { Switch } from '../components/ui/switch'
import { Row } from './Row'
import { Section } from './Section'

const SIDES = ['left', 'right', 'top', 'bottom'] as const

export function OverlaysSection() {
  return (
    <Section title="Overlays">
      <Row>
        <Dialog>
          <DialogTrigger render={<Button />}>Dialog</DialogTrigger>
          <DialogContent
            title="Rename Graph"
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
            <Field label="Graph Name">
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
            <SheetTrigger render={<Button />}>
              Sheet {side[0].toUpperCase()}
              {side.slice(1)}
            </SheetTrigger>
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
              <Switch label="Show Grid" defaultChecked />
            </SheetContent>
          </Sheet>
        ))}
      </Row>
    </Section>
  )
}
