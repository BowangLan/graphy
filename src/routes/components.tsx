import { createFileRoute } from '@tanstack/react-router'
import { Showcase } from '../showcase/Showcase'

export const Route = createFileRoute('/components')({
  component: Showcase,
})
