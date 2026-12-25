import { ButtonSection } from './ButtonSection'
import { FieldsSection } from './FieldsSection'
import { LayoutSection } from './LayoutSection'
import { OverlaysSection } from './OverlaysSection'
import { TogglesSection } from './TogglesSection'

/** Every shared component on one page, at /components. */
export function Showcase() {
  return (
    <main className="mx-auto flex max-w-3xl flex-col gap-6 p-4 py-8">
      <h1 className="text-2xl font-semibold">Components</h1>
      <ButtonSection />
      <FieldsSection />
      <TogglesSection />
      <OverlaysSection />
      <LayoutSection />
    </main>
  )
}
