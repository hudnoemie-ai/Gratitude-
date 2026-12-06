// Edge Function « fetch-meta » (Gratitude)
// Reçoit { url } et renvoie { title, image, store, price, currency }.
// Remplace Microlink : la page du produit est lue côté serveur (le navigateur n'a pas le droit de le faire),
// puis on lit les données JSON-LD (schema.org Product / Offer) et les balises og:/product:.
import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { extractMeta } from "./parse.ts";

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...CORS, "Content-Type": "application/json" } });

const MAX_BYTES = 1_500_000;
const TIMEOUT_MS = 8000;
const UA = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36";

/* ---------- protection : on ne lit que des sites publics (pas le réseau interne) ---------- */
function privateIPv4(h: string): boolean {
  const p = h.split(".").map(Number);
  const [a, b] = p;
  return a === 0 || a === 10 || a === 127 || (a === 169 && b === 254) || (a === 172 && b >= 16 && b <= 31) ||
    (a === 192 && b === 168) || (a === 100 && b >= 64 && b <= 127) || (a === 192 && b === 0) || a >= 224;
}
function privateHost(host: string): boolean {
  const h = host.toLowerCase().replace(/^\[|\]$/g, "");
  if (h.includes(":")) return true; // adresse IPv6 écrite en dur : refusée
  if (/^\d+\.\d+\.\d+\.\d+$/.test(h)) return privateIPv4(h);
  if (!h.includes(".")) return true;
  return /(^|\.)(localhost|local|internal|lan|home|corp|intranet)$/.test(h);
}
async function resolvesToPublic(host: string): Promise<boolean> {
  if (/^\d+\.\d+\.\d+\.\d+$/.test(host)) return true; // déjà vérifié par privateHost
  try {
    const a = await Deno.resolveDns(host, "A");
    if (a.some(privateIPv4)) return false;
  } catch { /* pas de réponse DNS : le fetch échouera de lui-même */ }
  try {
    const a6 = await Deno.resolveDns(host, "AAAA");
    if (a6.some((x) => /^(::1?$|fc|fd|fe80)/i.test(x))) return false;
  } catch { /* idem */ }
  return true;
}

async function safeFetch(start: string): Promise<{ res: Response; url: URL }> {
  let url = new URL(start);
  for (let hop = 0; hop < 5; hop++) {
    if (!/^https?:$/.test(url.protocol)) throw new Error("bad_url");
    if (url.username || url.password) throw new Error("bad_url");
    if (url.port && !["80", "443"].includes(url.port)) throw new Error("bad_url");
    if (privateHost(url.hostname) || !(await resolvesToPublic(url.hostname))) throw new Error("blocked");
    const res = await fetch(url, {
      redirect: "manual",
      signal: AbortSignal.timeout(TIMEOUT_MS),
      headers: {
        "User-Agent": UA,
        "Accept": "text/html,application/xhtml+xml;q=0.9,*/*;q=0.5",
        "Accept-Language": "fr-FR,fr;q=0.9,en;q=0.6",
      },
    });
    if (res.status >= 300 && res.status < 400) {
      const loc = res.headers.get("location");
      await res.body?.cancel();
      if (!loc) throw new Error("redirect");
      url = new URL(loc, url);
      continue;
    }
    return { res, url };
  }
  throw new Error("too_many_redirects");
}

async function readText(res: Response): Promise<string> {
  const ct = res.headers.get("content-type") || "";
  const label = (ct.match(/charset=([\w-]+)/i) || [])[1] || "utf-8";
  let dec: TextDecoder;
  try { dec = new TextDecoder(label); } catch { dec = new TextDecoder("utf-8"); }
  const reader = res.body?.getReader();
  if (!reader) return "";
  let out = "", size = 0;
  while (size < MAX_BYTES) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.length;
    out += dec.decode(value, { stream: true });
  }
  await reader.cancel().catch(() => {});
  return out + dec.decode();
}

/* ---------- accès réservé aux comptes connectés (la plateforme a déjà vérifié la signature du jeton) ---------- */
function isLoggedIn(req: Request): boolean {
  try {
    const token = (req.headers.get("authorization") || "").replace(/^Bearer\s+/i, "");
    const payload = JSON.parse(atob(token.split(".")[1].replace(/-/g, "+").replace(/_/g, "/")));
    return payload.role === "authenticated";
  } catch {
    return false;
  }
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
  if (req.method !== "POST") return json({ error: "method" }, 405);
  if (!isLoggedIn(req)) return json({ error: "auth" }, 401);

  let target: string;
  try {
    const body = await req.json();
    target = String(body?.url ?? "").trim();
    if (!/^https?:\/\//i.test(target)) target = "https://" + target;
    new URL(target);
  } catch {
    return json({ error: "bad_url" }, 400);
  }

  try {
    const { res, url } = await safeFetch(target);
    if (!res.ok) return json({ error: "http_" + res.status }, 502);
    const ct = res.headers.get("content-type") || "";
    if (!/html|xml/i.test(ct)) {
      await res.body?.cancel();
      return json({ title: "", image: "", store: url.hostname.replace(/^www\./, ""), price: null, currency: null });
    }
    const html = await readText(res);
    return json(extractMeta(html, url.href));
  } catch (e) {
    const msg = e instanceof Error ? e.message : "fetch";
    return json({ error: msg === "blocked" || msg === "bad_url" ? msg : "fetch_failed" }, msg === "blocked" || msg === "bad_url" ? 400 : 502);
  }
});
