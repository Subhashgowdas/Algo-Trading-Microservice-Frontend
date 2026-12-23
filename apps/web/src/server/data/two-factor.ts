import 'server-only';

import { withAccessToken } from '../backend';
import { twoFactorStatus, type TwoFactorStatus } from '../upstream/auth';

export function getTwoFactorStatus(): Promise<TwoFactorStatus> {
  return withAccessToken((token) => twoFactorStatus(token));
}
