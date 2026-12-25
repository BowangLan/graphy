/**
 * Icons a node can use, by our own names. Maps store these names, so they
 * mustn't depend on the icon library. See library.ts for the drawings.
 */
export const ICON_LABELS = {
  text: 'Text',
  idea: 'Idea',
  star: 'Star',
  heart: 'Heart',
  flag: 'Flag',
  bookmark: 'Bookmark',
  tag: 'Tag',
  pin: 'Pin',
  done: 'Done',
  task: 'Task',
  question: 'Question',
  info: 'Info',
  warning: 'Warning',
  bolt: 'Bolt',
  fire: 'Fire',
  target: 'Target',
  rocket: 'Rocket',
  trophy: 'Trophy',
  calendar: 'Calendar',
  clock: 'Clock',
  person: 'Person',
  people: 'People',
  chat: 'Chat',
  mail: 'Mail',
  phone: 'Phone',
  link: 'Link',
  globe: 'Globe',
  place: 'Place',
  home: 'Home',
  work: 'Work',
  money: 'Money',
  cart: 'Cart',
  chart: 'Chart',
  database: 'Database',
  code: 'Code',
  settings: 'Settings',
  lock: 'Lock',
  file: 'File',
  folder: 'Folder',
  image: 'Image',
} as const

export type IconName = keyof typeof ICON_LABELS

export const ICON_NAMES = Object.keys(ICON_LABELS) as IconName[]
