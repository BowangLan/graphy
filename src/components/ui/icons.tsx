import type { SVGProps } from 'react'

function Icon(props: SVGProps<SVGSVGElement>) {
  return (
    <svg
      width="14"
      height="14"
      viewBox="0 0 16 16"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      aria-hidden="true"
      {...props}
    />
  )
}

export const CheckIcon = (props: SVGProps<SVGSVGElement>) => (
  <Icon {...props}>
    <path d="m3 8.5 3.5 3.5L13 4.5" />
  </Icon>
)

export const ChevronDownIcon = (props: SVGProps<SVGSVGElement>) => (
  <Icon {...props}>
    <path d="m4 6 4 4 4-4" />
  </Icon>
)

export const CloseIcon = (props: SVGProps<SVGSVGElement>) => (
  <Icon {...props}>
    <path d="m4 4 8 8M12 4l-8 8" />
  </Icon>
)

export const KeyboardIcon = (props: SVGProps<SVGSVGElement>) => (
  <Icon {...props}>
    <path d="M1.75 3.75h12.5v8.5H1.75zM4 6.5h1M7.5 6.5h1M11 6.5h1M5 9.75h6" />
  </Icon>
)

export const LayoutIcon = (props: SVGProps<SVGSVGElement>) => (
  <Icon {...props}>
    <path d="M1.75 2.75h3.5v3.5h-3.5zM1.75 9.75h3.5v3.5h-3.5zM10.75 2.75h3.5v3.5h-3.5zM10.75 9.75h3.5v3.5h-3.5zM5.25 4.5h5.5M5.25 11.5h5.5" />
  </Icon>
)

export const MinusIcon = (props: SVGProps<SVGSVGElement>) => (
  <Icon {...props}>
    <path d="M3 8h10" />
  </Icon>
)

export const SettingsIcon = (props: SVGProps<SVGSVGElement>) => (
  <Icon {...props}>
    <path d="M1.75 5h6M11.25 5h3M1.75 11h3M8.25 11h6M7.75 3.25h3.5v3.5h-3.5zM4.75 9.25h3.5v3.5h-3.5z" />
  </Icon>
)

export const PlusIcon = (props: SVGProps<SVGSVGElement>) => (
  <Icon {...props}>
    <path d="M3 8h10M8 3v10" />
  </Icon>
)

export const SearchIcon = (props: SVGProps<SVGSVGElement>) => (
  <Icon {...props}>
    <circle cx="7" cy="7" r="4.25" />
    <path d="m10.25 10.25 3.5 3.5" />
  </Icon>
)
