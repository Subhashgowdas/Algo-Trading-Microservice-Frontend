import 'server-only';

import QRCode from 'qrcode';

/**
 * The otpauth:// URI as an SVG QR code in a data: URI, drawn on the server so the secret never
 * goes to a third-party QR service and the page needs no extra script (the CSP allows data:
 * images).
 */
export async function qrDataUri(text: string): Promise<string> {
  const svg = await QRCode.toString(text, {
    type: 'svg',
    errorCorrectionLevel: 'M',
    margin: 1,
    color: { dark: '#0a0d14', light: '#ffffff' },
  });
  return `data:image/svg+xml;base64,${Buffer.from(svg).toString('base64')}`;
}
