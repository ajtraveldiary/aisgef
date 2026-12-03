import { createRemoteJWKSet, jwtVerify, type JWTVerifyGetKey } from 'jose';
import { env } from 'cloudflare:workers';

export type AdminIdentity = { email: string };

export type AuthResult =
  | { ok: true; admin: AdminIdentity }
  | { ok: false; status: 401 | 403 | 503; reason: string };

// One key set per team domain, kept for the life of the Worker isolate (jose caches the keys).
const keySets = new Map<string, JWTVerifyGetKey>();

function normaliseTeamDomain(value: string): string | null {
  const trimmed = value.trim().replace(/\/+$/, '');
  if (!trimmed) return null;
  const withScheme = trimmed.startsWith('https://') ? trimmed : `https://${trimmed}`;
  try {
    const url = new URL(withScheme);
    // Only accept real Access team domains, never a key URL chosen by a request.
    if (!url.hostname.endsWith('.cloudflareaccess.com') || url.pathname !== '/') return null;
    return url.origin;
  } catch {
    return null;
  }
}

function allowlist(): Set<string> | null {
  const raw = env.ADMIN_EMAILS?.trim();
  if (!raw) return null;
  return new Set(raw.split(',').map((e) => e.trim().toLowerCase()).filter(Boolean));
}

/**
 * Checks that a request came through Cloudflare Access for the admin application.
 * Fails closed: if login is not configured, nobody gets in.
 */
export async function authenticateAdmin(request: Request): Promise<AuthResult> {
  // Local development (`npm run dev`) has no Access in front of it.
  // import.meta.env.DEV is false in every production build, so this branch is compiled out.
  if (import.meta.env.DEV) {
    return { ok: true, admin: { email: 'dev-admin@localhost' } };
  }

  const teamDomain = normaliseTeamDomain(env.ACCESS_TEAM_DOMAIN ?? '');
  const audience = (env.ACCESS_AUD ?? '').trim();
  if (!teamDomain || !audience) {
    return { ok: false, status: 503, reason: 'Admin login is not set up yet.' };
  }

  const token = request.headers.get('cf-access-jwt-assertion');
  if (!token) {
    return { ok: false, status: 401, reason: 'Sign in through the admin login page.' };
  }

  let keys = keySets.get(teamDomain);
  if (!keys) {
    keys = createRemoteJWKSet(new URL('/cdn-cgi/access/certs', teamDomain));
    keySets.set(teamDomain, keys);
  }

  try {
    const { payload } = await jwtVerify(token, keys, {
      issuer: teamDomain,
      audience,
      algorithms: ['RS256'],
      requiredClaims: ['exp', 'email'],
    });
    const email = String(payload.email ?? '').toLowerCase();
    if (!email) return { ok: false, status: 403, reason: 'Your login has no email address.' };

    const allowed = allowlist();
    if (allowed && !allowed.has(email)) {
      return { ok: false, status: 403, reason: `${email} is not an admin of this site.` };
    }
    return { ok: true, admin: { email } };
  } catch {
    return { ok: false, status: 401, reason: 'Your login could not be verified. Sign in again.' };
  }
}
