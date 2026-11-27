import * as React from 'react'
import { ExternalLink as ExternalIcon } from 'lucide-react'
import { useApp } from '@/app-context'
import { cn } from '@/lib/utils'

/**
 * A link that always opens in the OS browser via the validated main-process handler
 * (REQ-SYS-06/07). Never navigates the app window.
 */
export function ExternalLink({
  href,
  children,
  className
}: {
  href: string
  children: React.ReactNode
  className?: string
}) {
  const { openLink } = useApp()
  return (
    <a
      href={href}
      onClick={(e) => {
        e.preventDefault()
        void openLink(href)
      }}
      className={cn(
        'inline-flex items-center gap-1 font-medium text-primary underline underline-offset-4 hover:no-underline',
        className
      )}
    >
      {children}
      <ExternalIcon aria-hidden="true" className="size-3.5" />
      <span className="sr-only">(opens in your browser)</span>
    </a>
  )
}
