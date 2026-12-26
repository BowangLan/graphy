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

export const ChevronRightIcon = (props: SVGProps<SVGSVGElement>) => (
  <Icon {...props}>
    <path d="m6 4 4 4-4 4" />
  </Icon>
)

export const EditIcon = (props: SVGProps<SVGSVGElement>) => (
  <Icon {...props}>
    <path d="M11.25 2.25 13.75 4.75 5.25 13.25H2.75V10.75z" />
  </Icon>
)

export const AddChildIcon = (props: SVGProps<SVGSVGElement>) => (
  <Icon {...props}>
    <path d="M2.5 4h3v3h-3zM5.5 5.5H8v5h2.5M10.5 9h3v3h-3z" />
  </Icon>
)

export const ConnectIcon = (props: SVGProps<SVGSVGElement>) => (
  <Icon {...props}>
    <path d="M3 8h10M9.5 4.5 13 8l-3.5 3.5" />
  </Icon>
)

export const UnfoldIcon = (props: SVGProps<SVGSVGElement>) => (
  <Icon {...props}>
    <path d="M9.5 2.5h4v4M13.5 2.5 9 7M6.5 13.5h-4v-4M2.5 13.5 7 9" />
  </Icon>
)

export const FoldIcon = (props: SVGProps<SVGSVGElement>) => (
  <Icon {...props}>
    <path d="M10 6h3.5M10 6V2.5M13.5 2.5 10 6M6 10H2.5M6 10v3.5M2.5 13.5 6 10" />
  </Icon>
)

export const NotesIcon = (props: SVGProps<SVGSVGElement>) => (
  <Icon {...props}>
    <path d="M3.25 2.25h6.5l3 3v8.5h-9.5zM9.75 2.25v3h3M5.5 8h5M5.5 10.75h3.5" />
  </Icon>
)

export const DuplicateIcon = (props: SVGProps<SVGSVGElement>) => (
  <Icon {...props}>
    <path d="M5.5 5.5h8v8h-8zM10.5 5.5v-3h-8v8h3" />
  </Icon>
)

export const MoreHorizontalIcon = (props: SVGProps<SVGSVGElement>) => (
  <Icon {...props}>
    <circle cx="3.5" cy="8" r="1" fill="currentColor" stroke="none" />
    <circle cx="8" cy="8" r="1" fill="currentColor" stroke="none" />
    <circle cx="12.5" cy="8" r="1" fill="currentColor" stroke="none" />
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

export const PlayIcon = (props: SVGProps<SVGSVGElement>) => (
  <Icon {...props}>
    <path d="M4 2.5 13 8l-9 5.5Z" />
  </Icon>
)
