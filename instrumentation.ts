/**
 * ============================================================================
 * LESSON 10: LOGS — SHIPPING SERVER LOGS TO POSTHOG VIA OPENTELEMETRY
 * ============================================================================
 * PostHog logs are NOT another capture() call. Events and logs are different
 * products with different pipes:
 *
 *   - events  -> posthog-node -> /i/v0/e/        (analytics, people, funnels)
 *   - logs    -> OpenTelemetry -> /i/v1/logs     (the Logs tab)
 *
 * PostHog speaks the OpenTelemetry protocol (OTLP) for logs, which means
 * there is no "PostHog logging SDK" to learn: you configure the standard
 * OTel LoggerProvider with an OTLP HTTP exporter pointed at PostHog, and
 * anything that emits OTel log records shows up in PostHog > Logs.
 *
 * WHY THIS FILE IS CALLED instrumentation.ts: Next.js has a convention —
 * a root-level instrumentation.ts whose register() runs ONCE when the
 * server boots (enabled by default on Next 15+). That's the right moment
 * to wire up a process-wide logger, exactly like posthog-server.ts uses a
 * singleton for the event client.
 */
import { BatchLogRecordProcessor, LoggerProvider } from '@opentelemetry/sdk-logs'
import { OTLPLogExporter } from '@opentelemetry/exporter-logs-otlp-http'
import { logs } from '@opentelemetry/api-logs'
import { resourceFromAttributes } from '@opentelemetry/resources'

/**
 * The provider lives at module scope (not inside register()) ON PURPOSE:
 * route handlers import it to call forceFlush(). Why flushing matters:
 * the BatchLogRecordProcessor buffers records and sends them on a timer,
 * but serverless functions (Netlify, in our case) FREEZE the instant the
 * response is sent. Buffered logs that haven't been exported yet are
 * simply gone. "My logs only show up sometimes" is this, every time —
 * the exact same failure mode as unflushed posthog-node events described
 * in lib/posthog-server.ts.
 */
export const loggerProvider = new LoggerProvider({
  /**
   * service.name is how you'll filter in PostHog > Logs once you have
   * more than one app logging into the project. Set it even when you
   * only have one service; future-you has two.
   */
  resource: resourceFromAttributes({ 'service.name': 'hogprep' }),
  processors: [
    new BatchLogRecordProcessor({
      exporter: new OTLPLogExporter({
        /**
         * Same public phc_ key as everything else: log ingest is
         * write-only, so exposing-the-key rules from .env.local.example
         * apply unchanged. Note the endpoint is /i/v1/logs on the ingest
         * host — and like posthog-node, the server skips our /ingest
         * ad-blocker proxy (no ad blockers in a server process).
         */
        url: 'https://us.i.posthog.com/i/v1/logs',
        headers: {
          Authorization: `Bearer ${process.env.NEXT_PUBLIC_POSTHOG_KEY}`,
          // Required. Without it PostHog rejects the OTLP payload.
          'Content-Type': 'application/json',
        },
      }),
    }),
  ],
})

export function register() {
  /**
   * instrumentation.ts also runs for the Edge runtime, where the Node
   * OTel SDK doesn't work. Guard so we only register the provider in the
   * Node.js server process.
   */
  if (process.env.NEXT_RUNTIME === 'nodejs') {
    logs.setGlobalLoggerProvider(loggerProvider)
  }
}
