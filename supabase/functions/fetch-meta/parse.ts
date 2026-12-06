// Analyse d'une page HTML : titre, image, magasin, prix.
// Fonctions pures (aucune API Deno) pour pouvoir les tester facilement.

export type Meta = {
  title: string;
  image: string;
  store: string;
  price: number | null;
  currency: string | null;
};

const ENT: Record<string, string> = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " ", euro: "€" };

export function decodeEntities(s: string): string {
  return s.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (m, e: string) => {
    if (e[0] === "#") {
      const code = e[1].toLowerCase() === "x" ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10);
      try { return String.fromCodePoint(code); } catch { return m; }
    }
    return ENT[e.toLowerCase()] ?? m;
  });
}

const clean = (s: unknown) => decodeEntities(String(s ?? "")).replace(/\s+/g, " ").trim();

/** "1 299,00 €" → 1299 ; "12.50" → 12.5 ; 24 → 24 */
export function parsePrice(v: unknown): number | null {
  if (typeof v === "number") return Number.isFinite(v) && v > 0 ? Math.round(v * 100) / 100 : null;
  let s = String(v ?? "").replace(/[^\d.,]/g, "");
  if (!s) return null;
  const lc = s.lastIndexOf(","), ld = s.lastIndexOf(".");
  if (lc > -1 && ld > -1) {
    s = lc > ld ? s.replace(/\./g, "").replace(",", ".") : s.replace(/,/g, "");
  } else if (lc > -1) {
    s = /,\d{1,2}$/.test(s) ? s.replace(/,(?=\d{1,2}$)/, ".").replace(/,/g, "") : s.replace(/,/g, "");
  } else if (ld > -1 && (s.match(/\./g) || []).length > 1) {
    s = s.slice(0, ld).replace(/\./g, "") + s.slice(ld);
  }
  const n = parseFloat(s);
  return Number.isFinite(n) && n > 0 ? Math.round(n * 100) / 100 : null;
}

/** Balises <meta> → table clé (property / name / itemprop, en minuscules) → contenu. Le premier gagne. */
function readMetas(html: string): Map<string, string> {
  const out = new Map<string, string>();
  for (const tag of html.match(/<meta\b[^>]*>/gi) ?? []) {
    const attrs: Record<string, string> = {};
    for (const m of tag.matchAll(/([a-zA-Z:_-]+)\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'>]+))/g)) {
      attrs[m[1].toLowerCase()] = m[2] ?? m[3] ?? m[4] ?? "";
    }
    const key = (attrs.property || attrs.name || attrs.itemprop || "").toLowerCase();
    if (key && attrs.content !== undefined && !out.has(key)) out.set(key, clean(attrs.content));
  }
  return out;
}

const typeIs = (node: any, t: string) => {
  const ty = node?.["@type"];
  const list = Array.isArray(ty) ? ty : [ty];
  return list.some((x) => typeof x === "string" && x.split("/").pop()!.toLowerCase() === t.toLowerCase());
};

/** Tous les objets JSON-LD de la page, à plat (gère @graph, tableaux, objets imbriqués). */
function readJsonLd(html: string): any[] {
  const nodes: any[] = [];
  const walk = (x: any, depth = 0) => {
    if (!x || typeof x !== "object" || depth > 8) return;
    if (Array.isArray(x)) { x.forEach((y) => walk(y, depth + 1)); return; }
    nodes.push(x);
    for (const k of Object.keys(x)) if (typeof x[k] === "object") walk(x[k], depth + 1);
  };
  const re = /<script\b[^>]*type\s*=\s*["']?application\/ld\+json["']?[^>]*>([\s\S]*?)<\/script>/gi;
  for (const m of html.matchAll(re)) {
    let raw = m[1].trim().replace(/^\s*<!--/, "").replace(/-->\s*$/, "").replace(/^\s*\/\/<!\[CDATA\[|\/\/\]\]>\s*$/g, "");
    try { walk(JSON.parse(raw)); } catch { /* JSON cassé : on ignore ce bloc */ }
  }
  return nodes;
}

const first = (v: any): any => (Array.isArray(v) ? v[0] : v);

function imageOf(v: any): string {
  const x = first(v);
  if (!x) return "";
  if (typeof x === "string") return x;
  return String(x.url || x.contentUrl || "");
}

/** Cherche un prix dans un nœud Offer / AggregateOffer / priceSpecification. */
function offerPrice(offers: any): { price: number | null; currency: string | null } {
  const list = Array.isArray(offers) ? offers : offers ? [offers] : [];
  for (const o of list) {
    if (!o || typeof o !== "object") continue;
    const specs = Array.isArray(o.priceSpecification) ? o.priceSpecification : o.priceSpecification ? [o.priceSpecification] : [];
    const cands = [o.price, o.lowPrice, ...specs.map((s: any) => s?.price)];
    for (const c of cands) {
      const p = parsePrice(c);
      if (p != null) {
        const cur = o.priceCurrency || specs.find((s: any) => s?.priceCurrency)?.priceCurrency || null;
        return { price: p, currency: cur ? String(cur).toUpperCase() : null };
      }
    }
    if (o.offers) { const r = offerPrice(o.offers); if (r.price != null) return r; }
  }
  return { price: null, currency: null };
}

export function extractMeta(html: string, finalUrl: string): Meta {
  const metas = readMetas(html);
  const m = (...keys: string[]) => { for (const k of keys) { const v = metas.get(k); if (v) return v; } return ""; };
  const ld = readJsonLd(html);
  const products = ld.filter((n) => typeIs(n, "Product") || typeIs(n, "ProductGroup"));
  // ProductGroup : le prix est souvent dans les variantes
  const variants = products.flatMap((p) => (Array.isArray(p.hasVariant) ? p.hasVariant : []));
  const all = [...products, ...variants];

  let price: number | null = null, currency: string | null = null;
  for (const p of all) {
    const r = offerPrice(p.offers);
    if (r.price != null) { price = r.price; currency = r.currency; break; }
  }
  if (price == null) {
    // un Offer isolé dans le JSON-LD (sans Product parent clair)
    for (const n of ld) {
      if (typeIs(n, "Offer") || typeIs(n, "AggregateOffer")) {
        const r = offerPrice(n);
        if (r.price != null) { price = r.price; currency = r.currency; break; }
      }
    }
  }
  if (price == null) {
    const pm = m("product:price:amount", "og:price:amount", "product:sale_price:amount", "price", "twitter:data1");
    const p = parsePrice(pm);
    // twitter:data1 sert à tout (poids, auteur…) : on ne le garde que s'il ressemble à un prix
    const looksPrice = !metas.get("twitter:data1") || pm !== metas.get("twitter:data1") || /[€$£]|eur|usd|gbp/i.test(pm);
    if (p != null && looksPrice) {
      price = p;
      currency = (m("product:price:currency", "og:price:currency", "pricecurrency") || (/€|eur/i.test(pm) ? "EUR" : "")).toUpperCase() || null;
    }
  }

  const prod = products[0];
  const title = clean(prod?.name) || m("og:title", "twitter:title") ||
    clean((html.match(/<title[^>]*>([\s\S]*?)<\/title>/i) || [])[1]);

  let image = m("og:image:secure_url", "og:image", "og:image:url", "twitter:image", "twitter:image:src") || imageOf(prod?.image) ||
    (html.match(/<link[^>]+rel=["']image_src["'][^>]*href=["']([^"']+)["']/i) || [])[1] || "";
  if (image) {
    try {
      const u = new URL(decodeEntities(image), finalUrl);
      image = /^https?:$/.test(u.protocol) ? u.href : "";
    } catch { image = ""; }
  }

  let store = m("og:site_name", "application-name");
  if (!store) {
    try { store = new URL(finalUrl).hostname.replace(/^www\./, ""); } catch { /* ignore */ }
  }

  return { title: title.slice(0, 300), image, store: store.slice(0, 80), price, currency };
}
