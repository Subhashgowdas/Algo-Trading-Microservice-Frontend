import { cn } from '@algotrade/ui/cn';
import type { ReactNode } from 'react';

import { type Status, STATUS_LABEL } from './modules';

const PILL_TONE: Record<Status, string> = {
  live: 'bg-up/12 text-up',
  beta: 'bg-accent/12 text-accent',
  soon: 'bg-surface-2 text-fg-subtle',
  planned: 'bg-surface-2 text-fg-subtle',
};

/** Available / Beta / Coming soon / Planned, with a dot so the state is not told by colour alone. */
export function StatusPill({
  status,
  label,
  className,
}: {
  status: Status;
  /** Overrides the default wording, e.g. "Live" for a broker. */
  label?: string;
  className?: string;
}) {
  return (
    <span
      className={cn(
        'inline-flex h-6 shrink-0 items-center gap-1.5 rounded-full px-2.5 text-xs font-medium whitespace-nowrap',
        PILL_TONE[status],
        className,
      )}
    >
      <span
        aria-hidden
        className={cn('size-1.5 rounded-full bg-current', status === 'planned' && 'opacity-50')}
      />
      {label ?? STATUS_LABEL[status]}
    </span>
  );
}

/** One full-width band of the page. */
export function Band({
  id,
  alt = false,
  className,
  children,
}: {
  id?: string;
  /** The tinted background used on every other band. */
  alt?: boolean;
  className?: string;
  children: ReactNode;
}) {
  return (
    <section
      id={id}
      className={cn(
        'scroll-mt-20 px-[max(5vw,16px)] py-[clamp(64px,9vw,120px)]',
        alt && 'bg-surface-2',
      )}
    >
      <div className={cn('mx-auto max-w-[1240px]', className)}>{children}</div>
    </section>
  );
}

export function SectionHeading({
  kicker,
  title,
  sub,
  center = false,
  headingId,
}: {
  kicker?: ReactNode;
  title: ReactNode;
  sub?: ReactNode;
  center?: boolean;
  headingId?: string;
}) {
  return (
    <div className={cn(center && 'text-center [&>*]:mx-auto')}>
      {kicker ? (
        <p className="mb-3.5 font-mono text-[13.5px] font-medium text-accent">{kicker}</p>
      ) : null}
      <h2
        id={headingId}
        className="max-w-[18ch] text-[clamp(2rem,4.4vw,3.25rem)] leading-[1.04] font-semibold tracking-[-0.035em] text-balance"
      >
        {title}
      </h2>
      {sub ? (
        <p className="mt-4 max-w-[60ch] text-[18.5px] leading-[1.55] text-pretty text-fg-muted">
          {sub}
        </p>
      ) : null}
    </div>
  );
}

/** A tick in the brand colour before each item. */
export function TickList({ items, className }: { items: readonly string[]; className?: string }) {
  return (
    <ul className={cn('grid gap-2.5 text-[15px]', className)}>
      {items.map((item) => (
        <li key={item} className="flex gap-2.5">
          <span aria-hidden className="font-bold text-accent">
            ✓
          </span>
          <span>{item}</span>
        </li>
      ))}
    </ul>
  );
}
