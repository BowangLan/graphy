import { Button } from '../components/ui/button'
import { PlusIcon } from '../components/ui/icons'
import { Tooltip } from '../components/ui/tooltip'
import { Row } from './Row'
import { Section } from './Section'

export function ButtonSection() {
  return (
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
  )
}
