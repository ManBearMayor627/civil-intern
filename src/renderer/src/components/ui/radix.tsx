import * as React from 'react'
import { AlertDialog as AD, Checkbox as CheckboxPrimitive, RadioGroup, Select as SelectPrimitive, Tabs as TabsPrimitive } from 'radix-ui'
import { Check, ChevronDown } from 'lucide-react'
import { cn } from '@/lib/utils'
import { Button } from './button'

// ---- Radio cards ------------------------------------------------------------------

export interface RadioCardOption<T extends string> {
  value: T
  label: React.ReactNode
  description?: React.ReactNode
}

/** Radix RadioGroup rendered as cards: arrow keys move between options, Tab leaves the group. */
export function RadioCards<T extends string>({
  value,
  onValueChange,
  options,
  ariaLabel,
  className
}: {
  value: T | undefined
  onValueChange: (v: T) => void
  options: RadioCardOption<T>[]
  ariaLabel: string
  className?: string
}) {
  return (
    <RadioGroup.Root
      value={value}
      onValueChange={(v) => onValueChange(v as T)}
      aria-label={ariaLabel}
      className={cn('grid gap-3', className)}
    >
      {options.map((o) => (
        <RadioGroup.Item
          key={o.value}
          value={o.value}
          className="group flex items-start gap-3 rounded-lg border border-border bg-background p-4 text-left transition-colors hover:border-input focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring data-[state=checked]:border-primary data-[state=checked]:bg-primary-soft"
        >
          <span
            aria-hidden="true"
            className="mt-0.5 flex size-4 shrink-0 items-center justify-center rounded-full border-2 border-input group-data-[state=checked]:border-primary"
          >
            <RadioGroup.Indicator className="size-2 rounded-full bg-primary" />
          </span>
          <span className="space-y-0.5">
            <span className="block text-sm font-medium text-foreground">{o.label}</span>
            {o.description && <span className="block text-sm text-muted-foreground">{o.description}</span>}
          </span>
        </RadioGroup.Item>
      ))}
    </RadioGroup.Root>
  )
}

// ---- Tabs -------------------------------------------------------------------------

export const Tabs = TabsPrimitive.Root

export function TabsList({ className, ...props }: React.ComponentProps<typeof TabsPrimitive.List>) {
  return <TabsPrimitive.List className={cn('inline-flex flex-wrap gap-1 rounded-lg bg-surface-2 p-1', className)} {...props} />
}

export function TabsTrigger({ className, ...props }: React.ComponentProps<typeof TabsPrimitive.Trigger>) {
  return (
    <TabsPrimitive.Trigger
      className={cn(
        'inline-flex items-center gap-2 rounded-md px-3 py-1.5 text-sm font-medium text-muted-foreground transition-colors hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring data-[state=active]:bg-background data-[state=active]:text-foreground data-[state=active]:shadow-sm',
        className
      )}
      {...props}
    />
  )
}

export function TabsContent({ className, ...props }: React.ComponentProps<typeof TabsPrimitive.Content>) {
  return <TabsPrimitive.Content className={cn('mt-5', className)} {...props} />
}

// ---- Alert dialog -----------------------------------------------------------------

/** Modal with trapped focus; Escape closes and focus returns to the trigger. */
export function SimpleAlertDialog({
  open,
  onOpenChange,
  title,
  description,
  children,
  actionLabel = 'OK'
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  title: string
  description: React.ReactNode
  children?: React.ReactNode
  actionLabel?: string
}) {
  return (
    <AD.Root open={open} onOpenChange={onOpenChange}>
      <AD.Portal>
        <AD.Overlay className="fixed inset-0 z-40 bg-black/50" />
        <AD.Content className="fixed left-1/2 top-1/2 z-50 w-[min(92vw,28rem)] -translate-x-1/2 -translate-y-1/2 rounded-xl border border-border bg-background p-6 shadow-xl">
          <AD.Title className="text-lg font-semibold">{title}</AD.Title>
          <AD.Description className="mt-2 text-sm text-muted-foreground">{description}</AD.Description>
          {children}
          <div className="mt-6 flex justify-end">
            <AD.Action asChild>
              <Button>{actionLabel}</Button>
            </AD.Action>
          </div>
        </AD.Content>
      </AD.Portal>
    </AD.Root>
  )
}

// ---- Checkbox ---------------------------------------------------------------------

export function CheckboxField({
  id,
  label,
  checked,
  onCheckedChange
}: {
  id: string
  label: React.ReactNode
  checked: boolean
  onCheckedChange: (checked: boolean) => void
}) {
  return (
    <div className="flex items-center gap-3">
      <CheckboxPrimitive.Root
        id={id}
        checked={checked}
        onCheckedChange={(v) => onCheckedChange(v === true)}
        className="flex size-5 shrink-0 items-center justify-center rounded border-2 border-input bg-background focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring data-[state=checked]:border-primary data-[state=checked]:bg-primary"
      >
        <CheckboxPrimitive.Indicator>
          <Check aria-hidden="true" className="size-3.5 text-primary-foreground" strokeWidth={3} />
        </CheckboxPrimitive.Indicator>
      </CheckboxPrimitive.Root>
      <label htmlFor={id} className="cursor-pointer text-sm text-foreground">
        {label}
      </label>
    </div>
  )
}

// ---- Confirm dialog ---------------------------------------------------------------

/** Two-button confirmation. Escape or Cancel closes it; focus returns to the trigger. */
export function ConfirmDialog({
  open,
  onOpenChange,
  title,
  description,
  confirmLabel,
  onConfirm,
  destructive = false
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  title: string
  description: React.ReactNode
  confirmLabel: string
  onConfirm: () => void
  destructive?: boolean
}) {
  return (
    <AD.Root open={open} onOpenChange={onOpenChange}>
      <AD.Portal>
        <AD.Overlay className="fixed inset-0 z-40 bg-black/50" />
        <AD.Content className="fixed left-1/2 top-1/2 z-50 w-[min(92vw,28rem)] -translate-x-1/2 -translate-y-1/2 rounded-xl border border-border bg-background p-6 shadow-xl">
          <AD.Title className="text-lg font-semibold">{title}</AD.Title>
          <AD.Description className="mt-2 text-sm text-muted-foreground">{description}</AD.Description>
          <div className="mt-6 flex justify-end gap-3">
            <AD.Cancel asChild>
              <Button variant="secondary">Cancel</Button>
            </AD.Cancel>
            <AD.Action asChild>
              <Button variant={destructive ? 'danger' : 'primary'} onClick={onConfirm}>
                {confirmLabel}
              </Button>
            </AD.Action>
          </div>
        </AD.Content>
      </AD.Portal>
    </AD.Root>
  )
}

// ---- Select -----------------------------------------------------------------------

const NONE = '__none__'

/** Labelled single select. An empty string value means "no selection". */
export function SelectField({
  id,
  value,
  onValueChange,
  options,
  placeholder,
  noneLabel
}: {
  id: string
  value: string
  onValueChange: (value: string) => void
  options: readonly (string | { value: string; label: string })[]
  placeholder: string
  /** Adds a first option that clears the selection. */
  noneLabel?: string
}) {
  return (
    <SelectPrimitive.Root value={value || (noneLabel ? NONE : '')} onValueChange={(v) => onValueChange(v === NONE ? '' : v)}>
      <SelectPrimitive.Trigger
        id={id}
        className="flex h-10 w-full items-center justify-between gap-2 rounded-md border border-input bg-background px-3 text-left text-sm text-foreground focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-ring data-[placeholder]:text-muted-foreground"
      >
        <SelectPrimitive.Value placeholder={placeholder} />
        <SelectPrimitive.Icon>
          <ChevronDown aria-hidden="true" className="size-4 text-muted-foreground" />
        </SelectPrimitive.Icon>
      </SelectPrimitive.Trigger>
      <SelectPrimitive.Portal>
        <SelectPrimitive.Content
          position="popper"
          sideOffset={4}
          className="z-50 max-h-80 min-w-[var(--radix-select-trigger-width)] overflow-hidden rounded-md border border-border bg-background shadow-lg"
        >
          <SelectPrimitive.Viewport className="p-1">
            {[...(noneLabel ? [{ value: NONE, label: noneLabel }] : []), ...options]
              .map((o) => (typeof o === 'string' ? { value: o, label: o } : o))
              .map((o) => (
              <SelectPrimitive.Item
                key={o.value}
                value={o.value}
                className="relative flex cursor-pointer select-none items-center rounded py-2 pl-8 pr-3 text-sm text-foreground outline-none data-[highlighted]:bg-primary-soft data-[highlighted]:text-primary-soft-foreground"
              >
                <SelectPrimitive.ItemIndicator className="absolute left-2 inline-flex">
                  <Check aria-hidden="true" className="size-4" />
                </SelectPrimitive.ItemIndicator>
                <SelectPrimitive.ItemText>{o.label}</SelectPrimitive.ItemText>
              </SelectPrimitive.Item>
            ))}
          </SelectPrimitive.Viewport>
        </SelectPrimitive.Content>
      </SelectPrimitive.Portal>
    </SelectPrimitive.Root>
  )
}
