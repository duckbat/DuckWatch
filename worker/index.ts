import handler from 'vinext/server/fetch-handler';
import { visitorKey } from '../lib/server/rate-limit';
import { jsonError } from '../lib/server/request';
import { withSecurityHeaders } from '../lib/server/security-headers';

// eBay sends account notifications in bursts and disables the API keys when they are refused.
const UNLIMITED_PATH = '/api/ebay/account-deletion';

async function overLimit(request: Request, env: Cloudflare.Env) {
  const ip = request.headers.get('cf-connecting-ip');
  if (!env.API_LIMITER || !ip || new URL(request.url).pathname === UNLIMITED_PATH) return false;
  // A failing limiter must not take the site down.
  return env.API_LIMITER.limit({ key: visitorKey(ip) }).then(
    (r) => !r.success,
    () => false,
  );
}

const worker = {
  async fetch(request: Request, env: Cloudflare.Env, ctx: ExecutionContext) {
    if (await overLimit(request, env))
      return jsonError(429, 'Too many requests. Wait a minute and try again.', { 'Retry-After': '60' });
    const response = await handler.fetch(request, env, ctx);
    // The dev server needs eval and its own socket, which the policy forbids.
    return import.meta.env.DEV ? response : withSecurityHeaders(response);
  },
  // Cron trigger (wrangler.jsonc, every 5 minutes): refreshes the most overdue popular watch, so each popular watch is
  // collected once a day. REFRESH_BATCH watches per run (default 1, about 40 source requests per watch).
  scheduled(_controller: ScheduledController, env: Cloudflare.Env, ctx: ExecutionContext) {
    // Loaded on demand: a static import would put the 15 MB catalog on every request's cold start.
    const run = async () => {
      const { runScheduledRefresh } = await import('../lib/market-archive/scheduled-refresh');
      return runScheduledRefresh(Math.min(10, Math.max(1, Number(env.REFRESH_BATCH) || 1)));
    };
    ctx.waitUntil(
      run().then(
        (r) => console.log(JSON.stringify({ event: 'scheduled-refresh', ...r })),
        (e) =>
          console.error(
            JSON.stringify({ event: 'scheduled-refresh-failed', message: e instanceof Error ? e.message : String(e) }),
          ),
      ),
    );
  },
};

export default worker;
