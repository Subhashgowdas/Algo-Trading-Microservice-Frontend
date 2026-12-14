import { onSessionEvents } from '@/server/session-events';
import { getSession } from '@/server/session/current';

/**
 * Server-sent events for the signed-in user: broker session changes (live, expiring, expired,
 * ended) as broker-service publishes them. The browser reconnects by itself if the stream drops.
 */
export const dynamic = 'force-dynamic';

const HEARTBEAT_MS = 25_000; // keeps proxies from closing an idle stream

export async function GET(request: Request): Promise<Response> {
  const current = await getSession();
  if (!current) return new Response(null, { status: 401 });
  const userId = current.session.userId;

  const encoder = new TextEncoder();
  let cleanup = () => {};
  const stream = new ReadableStream<Uint8Array>({
    start(controller) {
      const send = (text: string) => {
        try {
          controller.enqueue(encoder.encode(text));
        } catch {
          cleanup(); // the stream is already closed
        }
      };
      send('retry: 10000\n\n');
      const unsubscribe = onSessionEvents(userId, (event) => {
        send(`data: ${JSON.stringify(event)}\n\n`);
      });
      const heartbeat = setInterval(() => send(': keep-alive\n\n'), HEARTBEAT_MS);
      cleanup = () => {
        clearInterval(heartbeat);
        unsubscribe();
      };
      request.signal.addEventListener('abort', () => {
        cleanup();
        try {
          controller.close();
        } catch {
          // already closed
        }
      });
    },
    cancel() {
      cleanup();
    },
  });

  return new Response(stream, {
    headers: {
      'content-type': 'text/event-stream; charset=utf-8',
      'cache-control': 'no-store, no-transform',
      connection: 'keep-alive',
      'x-accel-buffering': 'no',
    },
  });
}
