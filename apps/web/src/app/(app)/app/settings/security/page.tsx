import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@algotrade/ui/card';
import { Skeleton } from '@algotrade/ui/skeleton';
import type { Metadata } from 'next';
import { Suspense } from 'react';

import { SessionList } from '@/features/sessions/session-list';
import { SignOutEverywhere } from '@/features/sessions/sign-out-everywhere';
import { getAuthSessions } from '@/server/data/sessions';
import { loadSignedIn } from '@/server/data/signed-in';
import { requireSession } from '@/server/session/current';

export const metadata: Metadata = { title: 'Security' };

const PATH = '/app/settings/security';

export default function SecurityPage() {
  return (
    <div className="grid gap-4">
      <Card>
        <CardHeader>
          <CardTitle>Signed-in browsers</CardTitle>
          <CardDescription>
            End any session you do not recognise, then change your password.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Suspense fallback={<Skeleton className="h-32" />}>
            <Sessions />
          </Suspense>
        </CardContent>
      </Card>
      <Card>
        <CardHeader>
          <CardTitle>Sign out everywhere</CardTitle>
          <CardDescription>For a lost device or a shared computer.</CardDescription>
        </CardHeader>
        <CardContent>
          <SignOutEverywhere />
        </CardContent>
      </Card>
    </div>
  );
}

async function Sessions() {
  const current = await requireSession(PATH);
  const sessions = await loadSignedIn(getAuthSessions, PATH);
  return (
    <SessionList initialSessions={sessions} currentSessionId={current.session.authSessionId} />
  );
}
