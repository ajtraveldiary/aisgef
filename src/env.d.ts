declare namespace App {
  interface Locals {
    /** Set by src/middleware.ts on /admin requests that passed the login check. */
    admin?: {
      email: string;
    };
  }
}

declare namespace Cloudflare {
  interface Env {
    /** Optional comma-separated allowlist, set as a secret: `npx wrangler secret put ADMIN_EMAILS`. */
    ADMIN_EMAILS?: string;
  }
}
