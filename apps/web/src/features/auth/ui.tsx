import { Button, type ButtonProps, buttonVariants } from '@algotrade/ui/button';
import { cn } from '@algotrade/ui/cn';
import { ArrowLeft, Check } from 'lucide-react';
import Link from 'next/link';
import type { ComponentProps, ReactNode } from 'react';

import { OfflineAlert } from './offline-alert';

/**
 * Building blocks of the sign-in screens (AUTH_SPEC.md): one column of at most 440 px, a large
 * heading, 48 px inputs and 50 px pill buttons.
 */

/** Text inputs and password inputs on these screens. */
export const authInputClass = 'h-12 rounded-[10px] px-3.5 text-[15px]';
/** FormField labels on these screens. */
export const authLabelClass = 'text-sm font-medium text-fg';

export function AuthScreen({
  title,
  description,
  topLink,
  back,
  above,
  children,
  footnote,
}: {
  title: string;
  description?: ReactNode;
  /** Top right of the page, e.g. "New to AlgoTrade? Create an account". */
  topLink?: ReactNode;
  /** A back link above the heading. */
  back?: { href: ComponentProps<typeof Link>['href']; label: string };
  /** Above the heading, after the back link (the sign-up stepper, an icon tile). */
  above?: ReactNode;
  children: ReactNode;
  footnote?: ReactNode;
}) {
  return (
    <div className="auth-screen grid w-full max-w-[440px] gap-7">
      {topLink ? (
        // Top right from 640 px; on phones it sits under the form (no room beside the logo).
        <div className="absolute top-0 right-0 hidden h-16 items-center px-8 text-sm text-fg-muted sm:flex lg:h-20">
          {topLink}
        </div>
      ) : null}
      {back || above ? (
        <div className="grid gap-6">
          {back ? (
            <Link
              href={back.href}
              className="inline-flex w-fit items-center gap-1.5 text-sm font-medium text-fg-muted hover:text-fg"
            >
              <ArrowLeft className="size-4" aria-hidden />
              {back.label}
            </Link>
          ) : null}
          {above}
        </div>
      ) : null}
      <div className="grid gap-2">
        <h1 className="text-[28px] leading-tight font-semibold tracking-[-0.035em] sm:text-[34px]">
          {title}
        </h1>
        {description ? <div className="text-base text-fg-muted">{description}</div> : null}
      </div>
      <OfflineAlert />
      {children}
      {topLink ? (
        <div className="text-center text-sm text-fg-muted sm:hidden">{topLink}</div>
      ) : null}
      {footnote ? <div className="text-[13px] text-fg-subtle">{footnote}</div> : null}
    </div>
  );
}

/** The primary button of a form: a verb in progress while it runs ("Signing in…"). */
export function SubmitButton({
  busy,
  busyLabel,
  children,
  className,
  ...props
}: ButtonProps & { busy: boolean; busyLabel: string }) {
  return (
    <Button
      type="submit"
      loading={busy}
      className={cn('h-[50px] w-full rounded-full text-[15px] font-semibold', className)}
      {...props}
    >
      <span aria-live="polite">{busy ? busyLabel : children}</span>
    </Button>
  );
}

export function TextLink({ className, ...props }: ComponentProps<typeof Link>) {
  return (
    <Link
      className={cn('font-medium text-accent underline-offset-4 hover:underline', className)}
      {...props}
    />
  );
}

/** A sign-in option that is not built yet: shown, but disabled and labelled as coming soon. */
export function ComingSoonOption({ children }: { children: ReactNode }) {
  return (
    <button
      type="button"
      disabled
      className="flex h-[50px] w-full cursor-not-allowed items-center justify-center gap-2.5 rounded-full border border-border-strong bg-surface text-[15px] font-medium text-fg-muted"
    >
      {children}
      <span className="rounded-full bg-surface-2 px-2 py-0.5 text-[11px] font-semibold text-fg-subtle">
        Coming soon
      </span>
    </button>
  );
}

export function OrDivider({ children }: { children: ReactNode }) {
  return (
    <div className="flex items-center gap-3 text-[13px] text-fg-subtle">
      <span className="h-px flex-1 bg-border" />
      {children}
      <span className="h-px flex-1 bg-border" />
    </div>
  );
}

export function Checkbox({
  label,
  className,
  ...props
}: Omit<ComponentProps<'input'>, 'type'> & { label: ReactNode }) {
  return (
    <label className={cn('flex cursor-pointer items-start gap-3 text-sm text-fg-muted', className)}>
      <input
        type="checkbox"
        className="mt-0.5 size-[18px] shrink-0 rounded accent-[var(--accent)]"
        {...props}
      />
      <span>{label}</span>
    </label>
  );
}

const SIGNUP_STEPS = ['Account', 'Verify email', 'Set up 2FA'] as const;

/** Sign-up progress: Account → Verify email → Set up 2FA. */
export function Stepper({ current }: { current: 0 | 1 | 2 }) {
  return (
    <ol aria-label="Sign-up progress" className="flex flex-wrap items-center gap-2 text-[13px]">
      {SIGNUP_STEPS.map((step, i) => (
        <li
          key={step}
          aria-current={i === current ? 'step' : undefined}
          className="flex items-center gap-2"
        >
          <span
            className={cn(
              'grid size-6 place-items-center rounded-full text-xs font-semibold',
              i < current && 'bg-up/15 text-up',
              i === current && 'bg-accent text-accent-fg',
              i > current && 'border border-border-strong text-fg-subtle',
            )}
          >
            {i < current ? <Check className="size-3.5" aria-label="Done" /> : i + 1}
          </span>
          <span className={i === current ? 'font-medium text-fg' : 'text-fg-muted'}>{step}</span>
          {i < SIGNUP_STEPS.length - 1 ? (
            <span aria-hidden className="mx-1 h-px w-6 bg-border-strong" />
          ) : null}
        </li>
      ))}
    </ol>
  );
}

/** A tinted icon square above a heading (session expired, password updated). */
export function IconTile({
  tone = 'accent',
  children,
}: {
  tone?: 'accent' | 'up' | 'warn';
  children: ReactNode;
}) {
  return (
    <span
      aria-hidden
      className={cn(
        'grid size-14 place-items-center rounded-2xl [&_svg]:size-7',
        tone === 'accent' && 'bg-accent/10 text-accent',
        tone === 'up' && 'bg-up/10 text-up',
        tone === 'warn' && 'bg-warn/10 text-warn',
      )}
    >
      {children}
    </span>
  );
}

/** A link styled as the screen's primary button ("Sign in again", "Continue to sign in"). */
export function PrimaryLink({
  className,
  variant = 'primary',
  ...props
}: ComponentProps<typeof Link> & { variant?: 'primary' | 'secondary' }) {
  return (
    <Link
      className={cn(
        buttonVariants({ variant }),
        'h-[50px] w-full rounded-full text-[15px] font-semibold',
        className,
      )}
      {...props}
    />
  );
}
