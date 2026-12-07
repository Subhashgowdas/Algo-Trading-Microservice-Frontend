'use client';

import type { SessionView } from '@algotrade/api-client';
import { Badge } from '@algotrade/ui/badge';
import { Button } from '@algotrade/ui/button';
import { toast } from '@algotrade/ui/toaster';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Monitor } from 'lucide-react';

import { sessionKeys } from '@/features/brokers/query-keys';
import { bff, errorMessage } from '@/lib/bff';
import { describeUserAgent, formatDateTime, formatRelative } from '@/lib/format';

/** Every browser signed in to this account; any but this one can be ended here. */
export function SessionList({
  initialSessions,
  currentSessionId,
}: {
  initialSessions: SessionView[];
  currentSessionId: string;
}) {
  const sessions = useQuery({
    queryKey: sessionKeys.all,
    queryFn: ({ signal }) => bff<SessionView[]>('auth/sessions', { signal }),
    initialData: initialSessions,
  });
  // This browser first, then the most recently used.
  const ordered = [...sessions.data].sort(
    (a, b) =>
      Number(b.sessionId === currentSessionId) - Number(a.sessionId === currentSessionId) ||
      (b.lastUsedAt ?? '').localeCompare(a.lastUsedAt ?? ''),
  );

  return (
    <ul className="divide-y divide-border rounded-lg border border-border">
      {ordered.map((session) => (
        <SessionRow
          key={session.sessionId}
          session={session}
          current={session.sessionId === currentSessionId}
        />
      ))}
    </ul>
  );
}

function SessionRow({ session, current }: { session: SessionView; current: boolean }) {
  const queryClient = useQueryClient();
  const end = useMutation({
    mutationFn: () => bff<void>(`auth/sessions/${session.sessionId ?? ''}`, { method: 'DELETE' }),
    onSuccess: () => {
      queryClient.setQueryData<SessionView[]>(sessionKeys.all, (list = []) =>
        list.filter((s) => s.sessionId !== session.sessionId),
      );
      toast.success('Session ended. That browser is signed out within 15 minutes.');
    },
    onError: (error) => toast.error(errorMessage(error)),
    onSettled: () => queryClient.invalidateQueries({ queryKey: sessionKeys.all }),
  });

  return (
    <li className="flex items-center gap-3 px-4 py-3">
      <Monitor className="size-5 shrink-0 text-fg-subtle" aria-hidden />
      <div className="grid min-w-0 flex-1 gap-0.5">
        <div className="flex items-center gap-2">
          <span className="truncate text-sm font-medium">
            {describeUserAgent(session.userAgent)}
          </span>
          {current ? <Badge tone="accent">This browser</Badge> : null}
        </div>
        <span className="truncate text-xs text-fg-subtle">
          {session.ipAddress ?? 'Unknown address'} · signed in {formatDateTime(session.startedAt)} ·
          active {formatRelative(session.lastUsedAt)}
        </span>
      </div>
      {current ? null : (
        <Button variant="ghost" size="sm" loading={end.isPending} onClick={() => end.mutate()}>
          End session
        </Button>
      )}
    </li>
  );
}
