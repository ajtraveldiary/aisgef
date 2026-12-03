// The Worker's entry point: Astro answers every request, and a schedule (see "triggers" in wrangler.jsonc)
// checks the connected YouTube channels for new videos.
import { handle } from '@astrojs/cloudflare/handler';
import { syncAllChannels } from './lib/youtube-channels';

export default {
  fetch: handle,
  async scheduled(_controller, _env, ctx) {
    ctx.waitUntil(syncAllChannels());
  },
} satisfies ExportedHandler<Env>;
