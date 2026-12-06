// Lit une page produit et renvoie titre, image, magasin et prix.
// Appelée par l'appli Gratitude (utilisateur connecté uniquement).
import "jsr:@supabase/functions-js/edge-runtime.d.ts";

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};
const json = (o: unknown, status = 200) =>
  new Response(JSON.stringify(o), { status, headers: { ...CORS, "Content-Type": "application/json" } });

const ent = (s: string) =>
  s.replace(/&amp;/g, "&").replace(/&quot;/g, '"').replace(/&#0?39;|&apos;/g, "'").replace(/&lt;/g, "<").replace(/&gt;/g, ">")
    .replace(/&#x([0-9a-f]+);/gi, (_, h) => String.fromCodePoint(parseInt(h, 16)))
    .replace(/&#(\d+);/g, (_, d) => String.fromCodePoint(Number(d))).trim();

function blocked(host: string) {
  const h = host.toLowerCase();
  if (!h.includes(".") || h === "localhost" || h.endsWith(".local") || h.endsWith(".internal")) return true;
  if (/^\d+\.\d+\.\d+\.\d+$/.test(h)) {
    const [a, b] = h.split(".").map(Number);
    return a === 10 || a === 127 || a === 0 || (a === 169 && b === 254) || (a === 172 && b >= 16 && b <= 31) || (a === 192 && b === 168);
  }
  return h.includes(":");
}

function metas(html: string) {
  const out: Record<string, string> = {};
  for (const m of html.matchAll(/<meta\b[^>]*>/gi)) {
    const tag = m[0];
    const key = /(?:property|name|itemprop)\s*=\s*["']([^"']+)["']/i.exec(tag)?.[1]?.toLowerCase();
    const val = /content\s*=\s*"([^"]*)"|content\s*=\s*'([^']*)'/i.exec(tag);
    if (key && val && !(key in out)) out[key] = ent(val[1] ?? val[2] ?? "");
  }
  return out;
}

function ldProducts(html: string) {
  const found: any[] = [];
  const walk = (n: any) => {
    if (!n || typeof n !== "object") return;
    if (Array.isArray(n)) return n.forEach(walk);
    const t = [].concat(n["@type"] ?? []).join(",");
    if (/Product/i.test(t)) found.push(n);
    if (n["@graph"]) walk(n["@graph"]);
    if (n.mainEntity) walk(n.mainEntity);
    if (n.itemListElement) walk(n.itemListElement);
  };
  for (const m of html.matchAll(/<script[^>]+type\s*=\s*["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi)) {
    try { walk(JSON.parse(m[1].trim())); } catch { /* json invalide : on ignore */ }
  }
  return found;
}

const toNum = (v: unknown) => {
  if (v == null) return null;
  let s = String(v).replace(/[^\d.,]/g, "");
  if (!s) return null;
  if (s.includes(",") && s.includes(".")) s = s.lastIndexOf(",") > s.lastIndexOf(".") ? s.replace(/\./g, "").replace(",", ".") : s.replace(/,/g, "");
  else s = s.replace(",", ".");
  const n = parseFloat(s);
  return isFinite(n) && n > 0 && n < 100000 ? Math.round(n * 100) / 100 : null;
};

function priceOf(p: any): { price: number | null; currency: string } {
  const offers = [].concat(p?.offers ?? []).flatMap((o: any) => (o?.offers ? [].concat(o.offers) : [o]));
  for (const o of offers) {
    const spec = [].concat(o?.priceSpecification ?? [])[0] as any;
    const v = toNum(o?.price ?? o?.lowPrice ?? spec?.price);
    if (v) return { price: v, currency: String(o?.priceCurrency ?? spec?.priceCurrency ?? "") };
  }
  return { price: null, currency: "" };
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
  try {
    const { url } = await req.json();
    const u = new URL(String(url));
    if (!/^https?:$/.test(u.protocol) || blocked(u.hostname)) return json({ error: "url" }, 400);

    const ctl = new AbortController();
    const timer = setTimeout(() => ctl.abort(), 9000);
    const r = await fetch(u, {
      signal: ctl.signal,
      redirect: "follow",
      headers: {
        "User-Agent": "Mozilla/5.0 (Linux; Android 13; Pixel 7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Mobile Safari/537.36",
        "Accept": "text/html,application/xhtml+xml",
        "Accept-Language": "fr-FR,fr;q=0.9,en;q=0.6",
      },
    });
    if (!r.ok) { clearTimeout(timer); return json({ error: "http " + r.status }, 502); }
    if (blocked(new URL(r.url).hostname)) { clearTimeout(timer); return json({ error: "url" }, 400); }

    // on ne lit que le début de la page (1,5 Mo max)
    const reader = r.body!.getReader();
    const chunks: Uint8Array[] = [];
    let size = 0;
    while (size < 1_500_000) {
      const { done, value } = await reader.read();
      if (done || !value) break;
      chunks.push(value); size += value.length;
    }
    reader.cancel().catch(() => {});
    clearTimeout(timer);
    const buf = new Uint8Array(size);
    let o = 0; for (const c of chunks) { buf.set(c, o); o += c.length; }
    const html = new TextDecoder("utf-8").decode(buf);

    const m = metas(html);
    const prods = ldProducts(html);
    const p0 = prods[0] ?? {};
    const ldImg = [].concat(p0.image ?? [])[0] as any;
    let price: number | null = null, currency = "";
    for (const p of prods) { const x = priceOf(p); if (x.price) { price = x.price; currency = x.currency; break; } }
    if (!price) {
      price = toNum(m["product:price:amount"] ?? m["og:price:amount"] ?? m["twitter:data1"]?.match(/[\d.,]+\s*€|€\s*[\d.,]+/)?.[0] ?? m["price"]);
      currency = m["product:price:currency"] ?? m["og:price:currency"] ?? "";
    }
    const title = m["og:title"] || m["twitter:title"] || (typeof p0.name === "string" ? ent(p0.name) : "") ||
      ent(/<title[^>]*>([\s\S]*?)<\/title>/i.exec(html)?.[1] ?? "");
    let image = m["og:image"] || m["og:image:url"] || m["twitter:image"] || (typeof ldImg === "string" ? ldImg : ldImg?.url) || "";
    try { if (image) image = new URL(image, r.url).href; } catch { image = ""; }
    const store = m["og:site_name"] || (typeof p0.brand === "string" ? p0.brand : p0.brand?.name) || new URL(r.url).hostname.replace(/^www\./, "");

    return json({ title: title.slice(0, 200), image, store: String(store).slice(0, 80), price, currency });
  } catch (e) {
    return json({ error: String((e as Error)?.message ?? e) }, 500);
  }
});
