import { describe, expect, it } from 'vitest';

import { parseSessionEvent } from './session-events';

describe('parseSessionEvent', () => {
  it('reads an event from broker-service', () => {
    expect(
      parseSessionEvent(
        '{"type":"SESSION_EXPIRING","userId":7,"brokerCode":"ZERODHA","expiresAt":"2026-12-11T00:30:00Z","minutesLeft":5,"at":"x"}',
      ),
    ).toEqual({
      userId: 7,
      event: {
        type: 'SESSION_EXPIRING',
        brokerCode: 'ZERODHA',
        expiresAt: '2026-12-11T00:30:00Z',
        minutesLeft: 5,
      },
    });
  });

  it.each(['not json', '{"type":"OTHER","userId":7,"brokerCode":"Z"}', '{"type":"SESSION_LIVE"}'])(
    'ignores %s',
    (raw) => {
      expect(parseSessionEvent(raw)).toBeNull();
    },
  );
});
