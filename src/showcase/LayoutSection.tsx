import { Card } from '../components/ui/card'
import { Kbd } from '../components/ui/kbd'
import { Separator } from '../components/ui/separator'
import { Tab, TabPanel, Tabs, TabsList } from '../components/ui/tabs'
import { Section } from './Section'

export function LayoutSection() {
  return (
    <Section title="Layout">
      <Tabs defaultValue="card">
        <TabsList>
          <Tab value="card">Card</Tab>
          <Tab value="separator">Separator</Tab>
          <Tab value="kbd">Kbd</Tab>
        </TabsList>
        <TabPanel value="card">
          <Card className="text-muted">A bordered surface.</Card>
        </TabPanel>
        <TabPanel value="separator">
          <div className="flex h-4 items-center gap-3 text-muted">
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
  )
}
