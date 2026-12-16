// Envoi des notifications push (Web Push).
// - appelé par la base (en-tête x-push-secret) à chaque nouvelle notification ;
// - appelé par l'appli (jeton de l'utilisateur) pour récupérer la clé publique, ou envoyer un test.
import webpush from "npm:web-push@3.6.7";
import { createClient } from "npm:@supabase/supabase-js@2";

const sb = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};
const json = (o: unknown, status = 200) =>
  new Response(JSON.stringify(o), { status, headers: { ...cors, "Content-Type": "application/json" } });

// réglage de l'utilisateur : une clé par type de notification
const PREF = { idea: "idea", res: "res", pot: "pot", msg: "pot" } as Record<string, string>;

async function config() {
  const { data } = await sb.rpc("get_push_cfg");
  const cfg: Record<string, string> = {};
  for (const r of data || []) cfg[r.k] = r.v;
  if (!cfg.vapid_pub || !cfg.vapid_priv) {
    const k = webpush.generateVAPIDKeys();
    await sb.rpc("set_push_cfg", { p_k: "vapid_pub", p_v: k.publicKey });
    await sb.rpc("set_push_cfg", { p_k: "vapid_priv", p_v: k.privateKey });
    cfg.vapid_pub = k.publicKey; cfg.vapid_priv = k.privateKey;
  }
  webpush.setVapidDetails("mailto:isara.app.groupe@gmail.com", cfg.vapid_pub, cfg.vapid_priv);
  return cfg;
}

async function sendTo(userId: string, payload: Record<string, unknown>) {
  const { data: subs } = await sb.from("push_subscriptions").select("endpoint, p256dh, auth").eq("user_id", userId);
  let sent = 0;
  const errors: string[] = [];
  await Promise.all((subs || []).map(async (s) => {
    try {
      await webpush.sendNotification({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } }, JSON.stringify(payload), { TTL: 86400 });
      sent++;
    } catch (e) {
      const code = (e as { statusCode?: number }).statusCode;
      errors.push(String(code || (e as Error).message).slice(0, 80));
      if (code === 404 || code === 410) await sb.from("push_subscriptions").delete().eq("endpoint", s.endpoint);
    }
  }));
  return { sent, errors, subs: (subs || []).length };
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  let body: Record<string, any> = {};
  try { body = await req.json(); } catch { /* corps vide */ }
  const cfg = await config();

  // 1. appel de la base
  const secret = req.headers.get("x-push-secret");
  if (secret) {
    if (!cfg.secret || secret !== cfg.secret) return json({ error: "forbidden" }, 403);
    const { user_id, kind, title, list_id, item_id } = body;
    if (!user_id || !title) return json({ error: "bad request" }, 400);
    const { data: p } = await sb.from("profiles").select("notif_prefs").eq("id", user_id).maybeSingle();
    const prefs = (p?.notif_prefs || {}) as Record<string, boolean>;
    if (prefs[PREF[kind] || kind] === false) return json({ sent: 0, skipped: "pref" });
    // l'écran à ouvrir : le cadeau, la liste, les groupes (invitations) ou l'accueil
    const url = list_id ? `#/list/${list_id}${item_id ? "/" + item_id : ""}` : /^invite/.test(kind || "") ? "#/groups" : "#/";
    const r = await sendTo(user_id, {
      title: "Gratitude", body: title, url, tag: `${kind}:${item_id || list_id || ""}`,
    });
    return json(r);
  }

  // 2. appel de l'appli (utilisateur connecté)
  const token = (req.headers.get("authorization") || "").replace(/^Bearer\s+/i, "");
  const { data: u } = await sb.auth.getUser(token);
  if (!u?.user) return json({ error: "unauthorized" }, 401);
  if (body.action === "key") return json({ key: cfg.vapid_pub });
  if (body.action === "test") {
    // force : la notification s'affiche même si l'appli est ouverte
    const r = await sendTo(u.user.id, { title: "Gratitude", body: "Ça marche, tu recevras les notifications ici.", url: "#/settings", tag: "test", force: true });
    return json(r);
  }
  return json({ error: "bad request" }, 400);
});
