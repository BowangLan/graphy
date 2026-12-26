import type { KeyboardEventHandler, Ref } from 'react'
import { cn } from '../../components/ui/cn'
import { Checkbox } from '../../components/ui/checkbox'
import { Input } from '../../components/ui/input'
import { Select } from '../../components/ui/select'
import { control } from '../../components/ui/styles'
import { formatChoices, parseChoices, valueError } from '../../graph/attributes'
import type { EntityAttribute } from '../../graph/model'

type Props = {
  field?: EntityAttribute
  label?: string
  value: string
  onChange: (value: string) => void
  inputRef?: Ref<HTMLInputElement>
  onKeyDown?: KeyboardEventHandler<HTMLInputElement>
  inNode?: boolean
}

/** Shared by node editing, Quick Capture, sheet cells and batch changes. */
export function AttributeInput({
  field,
  label,
  value,
  onChange,
  inputRef,
  onKeyDown,
  inNode,
}: Props) {
  const name = label ?? field?.key ?? 'Value'
  const error = valueError(field, value)
  const missing = inNode && field?.required && !value.trim()
  const options =
    field?.kind === 'boolean'
      ? [
          { value: 'true', label: 'True' },
          { value: 'false', label: 'False' },
        ]
      : field?.kind === 'singleChoice'
        ? field.options.map((item) => ({ value: item, label: item }))
        : undefined
  if (options) {
    options.unshift({ value: '', label: 'None' })
    if (error) options.push({ value, label: value })
  }
  const selected = field?.kind === 'multipleChoice' ? parseChoices(value) : []
  const style = 'h-7 min-w-0 px-1.5 text-sm'
  return (
    <div className="flex min-w-0 flex-col gap-1" data-canvas-interactive="">
      <span className="text-xs font-medium wrap-break-word text-muted">
        {name}
        {field?.required && ' *'}
        {missing && <span className="ml-1.5 text-danger">Required</span>}
      </span>
      {field?.kind === 'multipleChoice' ? (
        <div
          role="group"
          aria-label={name}
          className="flex max-h-32 flex-col gap-1.5 overflow-y-auto border border-border bg-background p-1.5"
        >
          {Array.from(new Set([...field.options, ...selected])).map(
            (option) => (
              <Checkbox
                key={option}
                label={
                  <span className="text-sm wrap-break-word">{option}</span>
                }
                checked={selected.includes(option)}
                onCheckedChange={(checked) => {
                  const next = checked
                    ? [...selected, option]
                    : selected.filter((v) => v !== option)
                  onChange(formatChoices(next))
                }}
              />
            ),
          )}
        </div>
      ) : options ? (
        // Portaled menus move focus outside NodeView and would end the edit.
        inNode ? (
          <select
            aria-label={name}
            className={cn(control, style)}
            value={value}
            onChange={(event) => onChange(event.target.value)}
          >
            {options.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
        ) : (
          <Select
            aria-label={name}
            options={options}
            value={value}
            onValueChange={onChange}
            className={style}
          />
        )
      ) : (
        <Input
          aria-label={name}
          ref={inputRef}
          type={field?.kind === 'date' && !error ? 'date' : 'text'}
          inputMode={field?.kind === 'number' ? 'decimal' : undefined}
          placeholder={field?.kind === 'number' ? 'Number' : 'Enter value…'}
          className={style}
          value={value}
          onChange={(event) => onChange(event.target.value)}
          onKeyDown={onKeyDown}
        />
      )}
      {error && <p className="text-xs text-danger">{error}</p>}
    </div>
  )
}
