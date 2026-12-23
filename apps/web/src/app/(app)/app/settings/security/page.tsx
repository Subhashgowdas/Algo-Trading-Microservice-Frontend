import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@algotrade/ui/card';
import { Skeleton } from '@algotrade/ui/skeleton';
import type { Metadata } from 'next';
import { Suspense } from 'react';

import { TwoFactorCard } from '@/features/security/two-factor-card';
import { SessionList } from '@/features/sessions/session-list';
import { SignOutEverywhere } from '@/features/sessions/sign-out-everywhere';
import { getAuthSessions } from '@/server/data/sessions';
import { loadSignedIn } from '@/server/data/signed-in';
import { getTwoFactorStatus } from '@/server/data/two-factor';
import { requireSession } from '@/server/session/current';

export const metadata: Metadata = { title: 'Security' };

const PATH = '/app/settings/security';

export default function SecurityPage() {
  return (
    <div className="grid gap-4">
      <Card>
        <CardHeader>
          <CardTitle>Two-factor sign-in</CardTitle>
          <CardDescription>
            A code from your authenticator app at every sign-in, so a stolen password alone cannot
            reach your account.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Suspense fallback={<Skeleton className="h-28" />}>
            <TwoFactor />
          </Suspense>
        </CardContent>
      </Card>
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

async function TwoFactor() {
  await requireSession(PATH);
  const status = await loadSignedIn(getTwoFactorStatus, PATH);
  return <TwoFactorCard status={status} />;
}

async function Sessions() {
  const current = await requireSession(PATH);
  const sessions = await loadSignedIn(getAuthSessions, PATH);
  return (
    <SessionList initialSessions={sessions} currentSessionId={current.session.authSessionId} />
  );
}
