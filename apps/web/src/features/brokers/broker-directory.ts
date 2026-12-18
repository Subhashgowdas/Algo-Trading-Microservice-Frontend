/**
 * What the UI needs to know about brokers beyond the backend catalogue: where the user creates
 * an API app, and which brokers are planned. Supported brokers come from GET /brokers.
 */
export interface BrokerGuide {
  name: string;
  product: string;
  consoleUrl: string;
  consoleName: string;
}

const GUIDES: Record<string, BrokerGuide> = {
  ZERODHA: {
    name: 'Zerodha',
    product: 'Kite Connect',
    consoleUrl: 'https://developers.kite.trade/apps',
    consoleName: 'Kite Connect developer console',
  },
};

/** Next on the roadmap, in order. */
export const UPCOMING_BROKERS = ['Fyers', 'Upstox', 'Dhan', 'Angel One'] as const;

export function brokerGuide(code: string, fallbackName?: string): BrokerGuide {
  return (
    GUIDES[code] ?? {
      name: fallbackName ?? code,
      product: 'API',
      consoleUrl: '',
      consoleName: 'developer console',
    }
  );
}

/** The address the broker sends the user back to: it must be saved in the broker app exactly. */
export function redirectUrl(appOrigin: string, code: string): string {
  return `${appOrigin}/${code.toLowerCase()}/callback`;
}
