'use client';

import { Alert } from '@algotrade/ui/alert';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@algotrade/ui/card';
import { cn } from '@algotrade/ui/cn';
import { Skeleton } from '@algotrade/ui/skeleton';
import { useQuery } from '@tanstack/react-query';
import Link from 'next/link';

import { PAPER, brokerName } from '@/features/paper-trading/model';
import {
  ALL,
  CATEGORIES,
  type SettingView,
  formatValue,
  sourceLabel,
} from '@/features/trading-settings/model';
import { bff, errorMessage } from '@/lib/bff';

/**
 * The rules every plan here is checked against, as they apply now at this broker: each value, or
 * "Not set". Read only; they are changed in Settings (or by the admin, for the role).
 */
export function TradeRules({ broker }: { broker: string }) {
  const live = broker !== PAPER;
  const settings = useQuery({
    queryKey: ['workspace', 'rules', broker],
    queryFn: ({ signal }) =>
      bff<SettingView[]>(
        `trading-settings${live ? `?brokers=${encodeURIComponent(broker)}` : ''}`,
        {
          signal,
        },
      ),
    staleTime: 30_000,
  });
  const views = settings.data ?? [];
  const missing = views.filter(
    (v) => valueAt(v, broker) === null && v.definition.valueType !== 'BOOLEAN',
  );
  return (
    <Card>
      <CardHeader className="flex flex-row flex-wrap items-start justify-between gap-3">
        <div>
          <CardTitle>Trade rules{live ? ` · ${brokerName(broker)}` : ''}</CardTitle>
          <CardDescription>
            Every plan is checked against these before it is placed.
            {missing.length > 0
              ? ` ${missing.length} not set yet: until they are, no plan can be checked or placed.`
              : ''}
          </CardDescription>
        </div>
        <Link href="/app/settings/trading" className="text-sm text-accent hover:underline">
          Edit in settings
        </Link>
      </CardHeader>
      <CardContent className="grid gap-5">
        {settings.isError ? <Alert tone="error">{errorMessage(settings.error)}</Alert> : null}
        {settings.isPending ? <Skeleton className="h-64" /> : null}
        {CATEGORIES.map((category) => {
          const rows = views
            .filter((v) => v.definition.category === category.id)
            .sort((a, b) => a.definition.displayOrder - b.definition.displayOrder);
          if (rows.length === 0) return null;
          return (
            <section key={category.id} className="grid gap-1.5">
              <h3 className="text-xs font-medium tracking-wide text-fg-subtle uppercase">
                {category.title}
              </h3>
              <dl className="divide-y divide-border/60 rounded-md border border-border">
                {rows.map((view) => {
                  const scope = scopeAt(view, broker);
                  const value = scope?.value ?? null;
                  return (
                    <div
                      key={view.definition.key}
                      className="flex items-baseline gap-3 px-3 py-2 text-sm"
                    >
                      <dt
                        className="min-w-0 flex-1 truncate text-fg-muted"
                        title={view.definition.description}
                      >
                        {view.definition.label}
                      </dt>
                      <dd
                        className={cn(
                          'shrink-0 tabular-nums',
                          value === null ? 'text-warn' : 'font-medium text-fg',
                        )}
                      >
                        {value === null ? 'Not set' : formatValue(view.definition, value)}
                      </dd>
                      {scope && value !== null ? (
                        <dd className="hidden w-28 shrink-0 truncate text-right text-xs text-fg-subtle sm:block">
                          {sourceLabel(
                            scope.source,
                            scope.sourceRole,
                            scope.sourceScope,
                            scope.scope,
                          )}
                        </dd>
                      ) : null}
                    </div>
                  );
                })}
              </dl>
            </section>
          );
        })}
      </CardContent>
    </Card>
  );
}

/** The value as it applies at this broker: its own scope first, else all brokers. */
function scopeAt(view: SettingView, broker: string) {
  return (
    (broker !== PAPER
      ? view.scopes.find((s) => s.scope === broker && s.value !== null)
      : undefined) ?? view.scopes.find((s) => s.scope === ALL)
  );
}

function valueAt(view: SettingView, broker: string): string | null {
  return scopeAt(view, broker)?.value ?? null;
}
