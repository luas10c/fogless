import type {
  AnchorHTMLAttributes,
  HTMLAttributes,
  LiHTMLAttributes,
  ReactNode,
  Ref
} from 'react'
import { ReactComponent as CaretRightIcon } from '#/assets/caret-right.svg'
import { cn } from '#/lib/cn'

export interface BreadcrumbRootProps extends HTMLAttributes<HTMLElement> {
  ref?: Ref<HTMLElement>
}

export function BreadcrumbRoot({
  className = '',
  ref,
  ...props
}: BreadcrumbRootProps) {
  return (
    <nav
      ref={ref}
      aria-label="Breadcrumb"
      className={cn('min-w-0', className)}
      {...props}
    />
  )
}

export interface BreadcrumbListProps extends HTMLAttributes<HTMLOListElement> {
  ref?: Ref<HTMLOListElement>
}

export function BreadcrumbList({
  className = '',
  ref,
  ...props
}: BreadcrumbListProps) {
  return (
    <ol
      ref={ref}
      className={cn(
        'm-0 flex min-w-0 list-none items-center gap-1.5 p-0 text-sm',
        className
      )}
      {...props}
    />
  )
}

export interface BreadcrumbItemProps extends LiHTMLAttributes<HTMLLIElement> {
  ref?: Ref<HTMLLIElement>
}

export function BreadcrumbItem({
  className = '',
  ref,
  ...props
}: BreadcrumbItemProps) {
  return (
    <li
      ref={ref}
      className={cn('inline-flex min-w-0 items-center gap-1.5', className)}
      {...props}
    />
  )
}

export interface BreadcrumbLinkProps
  extends AnchorHTMLAttributes<HTMLAnchorElement> {
  ref?: Ref<HTMLAnchorElement>
}

export function BreadcrumbLink({
  className = '',
  ref,
  ...props
}: BreadcrumbLinkProps) {
  return (
    <a
      ref={ref}
      className={cn(
        'truncate text-muted transition-colors hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent',
        className
      )}
      {...props}
    />
  )
}

export interface BreadcrumbPageProps extends HTMLAttributes<HTMLSpanElement> {
  ref?: Ref<HTMLSpanElement>
}

export function BreadcrumbPage({
  className = '',
  ref,
  ...props
}: BreadcrumbPageProps) {
  return (
    <span
      ref={ref}
      aria-current="page"
      className={cn('truncate font-medium text-foreground', className)}
      {...props}
    />
  )
}

export interface BreadcrumbSeparatorProps extends LiHTMLAttributes<HTMLLIElement> {
  children?: ReactNode
  ref?: Ref<HTMLLIElement>
}

export function BreadcrumbSeparator({
  children,
  className = '',
  ref,
  ...props
}: BreadcrumbSeparatorProps) {
  return (
    <li
      ref={ref}
      role="presentation"
      aria-hidden="true"
      className={cn('inline-flex shrink-0 items-center text-muted', className)}
      {...props}
    >
      {children ?? (
        <CaretRightIcon
          width={12}
          height={12}
          aria-hidden="true"
          focusable="false"
        />
      )}
    </li>
  )
}

export const Breadcrumb = Object.assign(BreadcrumbRoot, {
  Root: BreadcrumbRoot,
  List: BreadcrumbList,
  Item: BreadcrumbItem,
  Link: BreadcrumbLink,
  Page: BreadcrumbPage,
  Separator: BreadcrumbSeparator
})
