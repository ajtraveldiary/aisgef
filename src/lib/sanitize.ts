/**
 * Cleans HTML from the admin editor before it is stored, using the Workers-native HTMLRewriter.
 * Allowlist approach: only the tags and attributes below survive.
 */

// Tags kept as they are.
const ALLOWED = new Set([
  'p', 'br', 'hr', 'h2', 'h3', 'h4',
  'strong', 'b', 'em', 'i', 'u', 's', 'code', 'pre',
  'a', 'ul', 'ol', 'li', 'blockquote',
  'table', 'thead', 'tbody', 'tr', 'th', 'td',
]);

// Tags removed together with everything inside them.
const DROP_WITH_CONTENT = new Set([
  'script', 'style', 'iframe', 'object', 'embed', 'form', 'input', 'button', 'textarea',
  'select', 'svg', 'math', 'template', 'noscript', 'link', 'meta', 'base', 'frame', 'frameset',
]);

// Attributes kept per tag (all others, including every on* handler, are removed).
const ALLOWED_ATTRS: Record<string, Set<string>> = {
  a: new Set(['href']),
  th: new Set(['colspan', 'rowspan']),
  td: new Set(['colspan', 'rowspan']),
  p: new Set(['class']),
};

// The only class an admin's HTML may carry: the dashed "placeholder" box.
const ALLOWED_CLASSES = new Set(['placeholder']);

function safeHref(value: string): string | null {
  const v = value.trim();
  if (v.startsWith('/') && !v.startsWith('//')) return v; // same-site path
  if (v.startsWith('#')) return v;
  try {
    const url = new URL(v);
    return ['http:', 'https:', 'mailto:', 'tel:'].includes(url.protocol) ? url.href : null;
  } catch {
    return null;
  }
}

export async function sanitizeHtml(input: string): Promise<string> {
  const rewriter = new HTMLRewriter()
    .on('*', {
      element(el) {
        const tag = el.tagName.toLowerCase();
        if (DROP_WITH_CONTENT.has(tag)) {
          el.remove();
          return;
        }
        if (!ALLOWED.has(tag)) {
          el.removeAndKeepContent();
          return;
        }
        const keep = ALLOWED_ATTRS[tag] ?? new Set<string>();
        // HTMLRewriter yields [name, value] pairs; the DOM lib's typing of `attributes` clashes with that.
        const names = Array.from(el.attributes as unknown as Iterable<[string, string]>, ([name]) => name);
        for (const name of names) {
          if (!keep.has(name.toLowerCase())) el.removeAttribute(name);
        }
        if (tag === 'a') {
          const href = safeHref(el.getAttribute('href') ?? '');
          if (href) {
            el.setAttribute('href', href);
            if (/^https?:/.test(href)) el.setAttribute('rel', 'noopener noreferrer');
          } else {
            el.removeAndKeepContent();
          }
        }
        if (tag === 'p') {
          const cls = (el.getAttribute('class') ?? '').split(/\s+/).filter((c) => ALLOWED_CLASSES.has(c));
          if (cls.length) el.setAttribute('class', cls.join(' '));
          else el.removeAttribute('class');
        }
      },
      comments(comment) {
        comment.remove();
      },
    })
    // Comments between top-level elements belong to no element, so the handler above never sees them.
    .onDocument({
      comments(comment) {
        comment.remove();
      },
    });

  const out = await rewriter.transform(new Response(input, { headers: { 'content-type': 'text/html' } })).text();
  // Drop empty paragraphs the editor leaves at the end (from pressing Enter after the last line).
  return out.trim().replace(/(?:\s*<p>(?:\s|&nbsp;|<br\s*\/?>)*<\/p>)+$/, '').trim();
}

/** True when the HTML has no visible text (e.g. "<p></p>" from an empty editor). */
export function isEmptyHtml(html: string): boolean {
  return html.replace(/<[^>]*>/g, '').replace(/&nbsp;/g, ' ').trim() === '' && !/<hr|<br/.test(html);
}
