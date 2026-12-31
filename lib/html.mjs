// HTML helpers without a parser dependency: entity decoding and tag stripping for the fields adapters read.

const NAMED = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " ", hellip: "…", mdash: "—", ndash: "–", lsquo: "'", rsquo: "'", ldquo: '"', rdquo: '"', copy: "©", reg: "®", eacute: "é", egrave: "è", agrave: "à", ccedil: "ç", auml: "ä", ouml: "ö", uuml: "ü", szlig: "ß", euro: "€", pound: "£", naira: "₦", rsquo: "'" };

export function decodeEntities(s) {
  return String(s ?? "")
    .replace(/&#x([0-9a-f]+);/gi, (_, h) => String.fromCodePoint(parseInt(h, 16)))
    .replace(/&#(\d+);/g, (_, d) => String.fromCodePoint(Number(d)))
    .replace(/&([a-z]+);/gi, (m, n) => (n.toLowerCase() in NAMED ? NAMED[n.toLowerCase()] : m));
}

/** Converts HTML to readable plain text: block-level tags become line breaks, the rest is dropped. */
export function stripHtml(html) {
  return decodeEntities(
    String(html ?? "")
      .replace(/<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>/gi, " ")
      .replace(/<!--[\s\S]*?-->/g, " ")
      .replace(/<(br|\/p|\/div|\/li|\/h[1-6]|\/tr|\/ul|\/ol|\/section|\/article|\/header|\/footer|\/blockquote)\b[^>]*>/gi, "\n")
      .replace(/<li\b[^>]*>/gi, "• ")
      .replace(/<[^>]+>/g, " ")
      .replace(/[ \t\u00a0]+/g, " ")
      .replace(/\s*\n\s*/g, "\n")
      .replace(/\n{3,}/g, "\n\n")
      .trim(),
  );
}

export const textOf = (html) => stripHtml(html).replace(/\s+/g, " ").trim();

/**
 * Reads schema.org microdata. Handles both `<tag itemprop="x" content="y">` and element content. Element content
 * is read with balanced tags, because a property such as `description` is often a <div> wrapping nested
 * sections; a lazy match would stop at the first nested </div>.
 * @returns {string[]} the values found, in document order
 */
export function microdata(html, prop) {
  const src = String(html ?? "");
  const out = [];
  const openRe = new RegExp(`<([a-z][a-z0-9-]*)\\b([^>]*?)>`, "gi");
  let m;
  while ((m = openRe.exec(src)) && out.length < 20) {
    const attrs = m[2];
    if (!new RegExp(`\\bitemprop="${prop}"`, "i").test(attrs)) continue;
    const content = /\bcontent="([^"]*)"/i.exec(attrs)?.[1];
    if (content !== undefined) { out.push(decodeEntities(content)); continue; }
    const tag = m[1].toLowerCase();
    if (["meta", "link", "img", "input", "br", "hr"].includes(tag) || /\/\s*$/.test(attrs)) continue;
    // find the matching close tag for `tag`
    const body = src.slice(openRe.lastIndex);
    const tagRe = new RegExp(`<(/?)${tag}\\b[^>]*>`, "gi");
    let depth = 1, t, end = body.length;
    while ((t = tagRe.exec(body))) {
      depth += t[1] ? -1 : 1;
      if (depth === 0) { end = t.index; break; }
    }
    // Like every other description path, block-level tags become line breaks so paragraphs survive.
    const text = stripHtml(body.slice(0, end));
    if (text) out.push(text);
  }
  return out;
}

/** Reads all JSON-LD blocks of a page as objects (flattening @graph). */
export function jsonLd(html) {
  const out = [];
  for (const m of String(html ?? "").matchAll(/<script[^>]*type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi)) {
    try {
      const j = JSON.parse(m[1]);
      for (const item of Array.isArray(j) ? j : j?.["@graph"] ?? [j]) out.push(item);
    } catch { /* malformed block */ }
  }
  return out;
}

export function htmlTitle(html) {
  const m = /<title[^>]*>([^<]*)<\/title>/i.exec(String(html ?? ""));
  return m ? textOf(m[1]) : null;
}
