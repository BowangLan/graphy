import { Outlet, createRootRoute } from '@tanstack/react-router'
import { TanStackRouterDevtools } from '@tanstack/react-router-devtools'
import { TooltipProvider } from '../components/ui/tooltip'

export const Route = createRootRoute({
  component: RootLayout,
  notFoundComponent: () => <p className="p-4">Page not found.</p>,
})

function RootLayout() {
  return (
    <TooltipProvider>
      <Outlet />
      <TanStackRouterDevtools />
    </TooltipProvider>
  )
}
