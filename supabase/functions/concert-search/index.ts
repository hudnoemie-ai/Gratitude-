// Recherche de dates de concerts / événements autour d'une adresse, dans deux sources :
// - Ticketmaster Discovery (secret TICKETMASTER_KEY) : concerts, tournées, gros festivals
// - DATAtourisme (secret DATATOURISME_KEY) : fêtes, marchés, médiéval, événements locaux
// Une source sans clé est simplement ignorée. Les clés ne sont jamais dans le code public.
import "jsr:@supabase/functions-js/edge-runtime.d.ts";

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const json = (b: unknown, s = 200) =>
  new Response(JSON.stringify(b), { status: s, headers: { ...CORS, "Content-Type": "application/json" } });

type Pt = { lat: number; lon: number; label: string };
const cache = new Map<string, { t: number; v: unknown }>();
const TTL = 30 * 60 * 1000;

async function geocode(addr: string): Promise<Pt | null> {
  const key = "g:" + addr.toLowerCase();
  const c = cache.get(key);
  if (c && Date.now() - c.t < 24 * 3600 * 1000) return c.v as Pt | null;
  const r = await fetch("https://api-adresse.data.gouv.fr/search/?limit=1&q=" + encodeURIComponent(addr));
  if (!r.ok) return null;
  const j = await r.json();
  const f = j?.features?.[0];
  const v = f ? { lon: f.geometry.coordinates[0], lat: f.geometry.coordinates[1], label: String(f.properties?.label || addr) } : null;
  cache.set(key, { t: Date.now(), v });
  return v;
}

const rad = (x: number) => (x * Math.PI) / 180;
function km(a: { lat: number; lon: number }, b: { lat: number; lon: number }) {
  const dLat = rad(b.lat - a.lat), dLon = rad(b.lon - a.lon);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLon / 2) ** 2;
  return Math.round(2 * 6371 * Math.asin(Math.sqrt(h)));
}

type Ev = { id: string; name: string; starts_at: string | null; venue: string | null; city: string | null; url: string | null; lat: number | null; lon: number | null; src: string };

async function fromTicketmaster(key: string, q: string, o: Pt, radius: number): Promise<Ev[] | string> {
  const u = new URL("https://app.ticketmaster.com/discovery/v2/events.json");
  u.searchParams.set("apikey", key);
  u.searchParams.set("keyword", q);
  u.searchParams.set("latlong", `${o.lat},${o.lon}`);
  u.searchParams.set("radius", String(radius));
  u.searchParams.set("unit", "km");
  u.searchParams.set("sort", "date,asc");
  u.searchParams.set("size", "20");
  u.searchParams.set("locale", "*");
  const r = await fetch(u);
  if (r.status === 401 || r.status === 403) return "bad_key";
  if (r.status === 429) return "rate_limit";
  if (!r.ok) return "upstream";
  const j = await r.json();
  return ((j?._embedded?.events ?? []) as any[]).map((e) => {
    const v = e?._embedded?.venues?.[0];
    const lat = v?.location ? Number(v.location.latitude) : NaN, lon = v?.location ? Number(v.location.longitude) : NaN;
    return {
      id: "tm:" + String(e.id),
      name: String(e.name || ""),
      starts_at: e.dates?.start?.dateTime || (e.dates?.start?.localDate ? e.dates.start.localDate + "T12:00:00Z" : null),
      venue: v?.name ?? null, city: v?.city?.name ?? null,
      url: typeof e.url === "string" ? e.url : null,
      lat: isFinite(lat) ? lat : null, lon: isFinite(lon) ? lon : null, src: "ticketmaster",
    };
  });
}

// DATAtourisme : les champs exacts varient selon les fiches, on lit donc avec prudence.
const txt = (x: any): string => {
  if (!x) return "";
  if (typeof x === "string") return x;
  if (Array.isArray(x)) return txt(x[0]);
  return txt(x.fr ?? x.en ?? Object.values(x)[0]);
};
async function fromDatatourisme(key: string, q: string, o: Pt, radius: number): Promise<Ev[] | string> {
  const u = new URL("https://api.datatourisme.fr/v1/entertainmentAndEvent");
  u.searchParams.set("search", q);
  u.searchParams.set("geo_distance", `${o.lat},${o.lon},${radius}km`);
  u.searchParams.set("page_size", "100");
  const r = await fetch(u, { headers: { "X-API-Key": key } });
  if (r.status === 401 || r.status === 403) return "bad_key";
  if (r.status === 429) return "rate_limit";
  if (!r.ok) return "upstream";
  const j = await r.json();
  const now = Date.now() - 24 * 3600 * 1000;
  const out: Ev[] = [];
  for (const p of (j?.objects ?? []) as any[]) {
    const base = String(p.uuid ?? p["@id"] ?? p.id ?? "");
    if (!base) continue;
    const loc = Array.isArray(p.isLocatedAt) ? p.isLocatedAt[0] : p.isLocatedAt;
    const geo = loc?.geo ?? {};
    const lat = Number(geo.latitude ?? geo.lat), lon = Number(geo.longitude ?? geo.lon);
    const addr = Array.isArray(loc?.address) ? loc.address[0] : loc?.address;
    const city = txt(addr?.hasAddressCity?.label) || txt(addr?.addressLocality) || null;
    const venue = txt(loc?.name) || txt(addr?.streetAddress) || null;
    const web = txt(p.hasBeenCreatedBy?.foaf_homepage) || txt(p.hasContact?.[0]?.foaf_homepage) || txt(p.homepage) || null;
    const periods: any[] = [].concat(p.takesPlaceAt ?? p.schema_startDate ?? []);
    for (const t of periods) {
      const sd = typeof t === "string" ? t : (t?.startDate ?? t?.schema_startDate);
      const d = sd ? Date.parse(String(sd).length === 10 ? sd + "T12:00:00Z" : sd) : NaN;
      if (!isFinite(d) || d < now) continue;
      out.push({
        id: ("dt:" + base).slice(0, 60) + "#" + String(sd).slice(0, 10),
        name: txt(p.label), starts_at: new Date(d).toISOString().replace(".000Z", ".000Z"),
        venue, city, url: web && web.startsWith("https://") ? web : null,
        lat: isFinite(lat) ? lat : null, lon: isFinite(lon) ? lon : null, src: "datatourisme",
      });
    }
  }
  return out;
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
  try {
    const tmKey = Deno.env.get("TICKETMASTER_KEY"), dtKey = Deno.env.get("DATATOURISME_KEY");
    if (!tmKey && !dtKey) return json({ error: "no_key" });
    const body = await req.json().catch(() => ({}));
    const q = String(body.q || "").trim().slice(0, 100);
    const address = String(body.address || "").trim().slice(0, 200);
    if (q.length < 2) return json({ error: "bad_query" }, 400);
    if (address.length < 2) return json({ error: "bad_address" }, 400);
    const radius = Math.min(300, Math.max(10, Math.round(Number(body.radius) || 100)));
    const refs: string[] = (Array.isArray(body.refs) ? body.refs : []).slice(0, 2).map((x: unknown) => String(x).trim().slice(0, 200)).filter(Boolean);

    const origin = await geocode(address);
    if (!origin) return json({ error: "address_not_found" });
    const refPts = await Promise.all(refs.map(geocode));

    const ck = `s:${q.toLowerCase()}|${origin.lat.toFixed(2)},${origin.lon.toFixed(2)}|${radius}|${tmKey ? 1 : 0}${dtKey ? 1 : 0}`;
    let cached = cache.get(ck);
    if (!cached || Date.now() - cached.t > TTL) {
      const jobs: Promise<Ev[] | string>[] = [];
      if (tmKey) jobs.push(fromTicketmaster(tmKey, q, origin, radius).catch(() => "upstream"));
      if (dtKey) jobs.push(fromDatatourisme(dtKey, q, origin, radius).catch(() => "upstream"));
      const res = await Promise.all(jobs);
      const ok = res.filter((x): x is Ev[] => Array.isArray(x));
      if (!ok.length) return json({ error: String(res[0]) });
      cached = { t: Date.now(), v: ok.flat() };
      cache.set(ck, cached);
    }
    const seen = new Set<string>();
    const out = (cached.v as Ev[]).filter((e) => e.starts_at && e.name && !seen.has(e.id) && seen.add(e.id))
      .sort((a, b) => String(a.starts_at).localeCompare(String(b.starts_at))).slice(0, 40)
      .map((e) => {
        const has = e.lat != null && e.lon != null;
        return {
          id: e.id.slice(0, 80), name: e.name.slice(0, 200), starts_at: e.starts_at,
          venue: e.venue ? e.venue.slice(0, 200) : null, city: e.city ? e.city.slice(0, 120) : null,
          url: e.url && e.url.startsWith("https://") ? e.url.slice(0, 600) : null, src: e.src,
          km_origin: has ? km(origin, e as any) : null,
          km_refs: refPts.map((p) => (p && has ? km(p, e as any) : null)),
        };
      });
    return json({ origin: origin.label, events: out });
  } catch (_e) {
    return json({ error: "server" }, 500);
  }
});
