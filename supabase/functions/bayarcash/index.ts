// Bayaran yuran online melalui Bayarcash (API v3).
//
//  POST JSON {action:"create", fee_ids:[...], channel}   (ibu bapa log masuk)  -> cipta bayaran, pulangkan URL
//  POST JSON {action:"verify", order:"..."}             (ibu bapa log masuk)  -> semak status & tanda yuran
//  POST JSON {action:"config"}                          (pentadbir)           -> adakah kunci sudah dimasukkan
//  POST JSON {action:"public_info"|"public_create"|"public_verify", token, order?, channel?}
//        (tanpa log masuk) pautan keluarga rahsia dari mesej WhatsApp -> satu bayaran untuk semua anak
//  POST form (callback pelayan ke pelayan daripada Bayarcash)           -> sahkan checksum, semak & tanda yuran
//
// Yuran hanya ditanda "dibayar" selepas status transaksi disahkan terus dengan API Bayarcash
// (GET /v3/transactions?order_number=...). Data callback atau return URL sahaja tidak dipercayai.
//
// Rahsia (Supabase > Edge Functions > Secrets):
//   BAYARCASH_TOKEN       Personal Access Token (API token) dari console.bayar.cash
//   BAYARCASH_SECRET      API Secret Key
//   BAYARCASH_PORTAL_KEY  Portal key
//   BAYARCASH_SANDBOX     "1" untuk ujian di sandbox (kosongkan untuk sebenar)
import { createClient } from "npm:@supabase/supabase-js@2.45.4";

const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
const SERVICE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const TOKEN = Deno.env.get("BAYARCASH_TOKEN") ?? "";
const SECRET = Deno.env.get("BAYARCASH_SECRET") ?? "";
const PORTAL = Deno.env.get("BAYARCASH_PORTAL_KEY") ?? "";
const SANDBOX = (Deno.env.get("BAYARCASH_SANDBOX") ?? "") === "1";
const API = SANDBOX ? "https://api.console.bayarcash-sandbox.com/v3" : "https://api.console.bayar.cash/v3";
const READY = !!TOKEN && !!PORTAL;
const SITE = "https://alfirdauscentre.com";
const CENTRE_EMAIL = "alfirdauslearningkb@gmail.com";
const CENTRE_PHONE = "0102427232";
const ALLOWED_ORIGINS = [SITE, "https://www.alfirdauscentre.com", "https://alfirdauscentre.github.io"];
// Saluran yang boleh dipilih oleh pusat (nombor rasmi Bayarcash)
const CHANNELS = [1, 6, 16, 12];

const admin = createClient(SUPABASE_URL, SERVICE_KEY, { auth: { persistSession: false } });

function cors(req: Request) {
  const o = req.headers.get("Origin") ?? "";
  return {
    "Access-Control-Allow-Origin": ALLOWED_ORIGINS.includes(o) || o.startsWith("http://localhost") || o.startsWith("http://127.0.0.1") ? o : SITE,
    "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Vary": "Origin",
  };
}
const json = (req: Request, body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors(req), "Content-Type": "application/json" } });

const klToday = () => new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kuala_Lumpur" }).format(new Date());
const MONTHS = ["Januari", "Februari", "Mac", "April", "Mei", "Jun", "Julai", "Ogos", "September", "Oktober", "November", "Disember"];
const round2 = (n: number) => Math.round(n * 100) / 100;

/* ---------- Checksum (HMAC-SHA256, nilai disusun ikut nama medan, dipisah "|") ---------- */
async function hmacHex(message: string) {
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(SECRET), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const sig = await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(message));
  return [...new Uint8Array(sig)].map((b) => b.toString(16).padStart(2, "0")).join("");
}
const checksumOf = (fields: Record<string, string>) => hmacHex(Object.keys(fields).sort().map((k) => fields[k] ?? "").join("|"));
function safeEq(a: string, b: string) {
  if (a.length !== b.length) return false;
  let d = 0; for (let i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return d === 0;
}
const CALLBACK_FIELDS = ["record_type", "transaction_id", "exchange_reference_number", "exchange_transaction_id", "order_number", "currency",
  "amount", "payer_name", "payer_email", "payer_bank_name", "status", "status_description", "datetime"];

async function bc(path: string, init: RequestInit = {}) {
  const res = await fetch(`${API}${path}`, {
    ...init,
    headers: { Authorization: `Bearer ${TOKEN}`, Accept: "application/json", "Content-Type": "application/json", ...(init.headers ?? {}) },
  });
  const text = await res.text();
  let body: any = null;
  try { body = JSON.parse(text); } catch { body = { raw: text.slice(0, 300) }; }
  if (!res.ok) throw Object.assign(new Error(`Bayarcash ${res.status}`), { status: res.status, body });
  return body;
}

async function tetapan() {
  const { data } = await admin.from("site_content").select("data").eq("key", "tetapan").maybeSingle();
  const d = (data?.data ?? {}) as Record<string, unknown>;
  const ch = Array.isArray(d.pay_channels) ? (d.pay_channels as unknown[]).map(Number).filter((n) => CHANNELS.includes(n)) : [];
  return { online: !!d.online_pay, channels: ch.length ? ch : [1] };
}

// Semak status dengan API Bayarcash dan tanda yuran jika berjaya. Selamat dipanggil berulang kali.
async function settle(order: string) {
  const { data: pay } = await admin.from("fee_payments").select("*").eq("bill_code", order).maybeSingle();
  if (!pay) return { status: "unknown" };
  if (pay.status === "paid") return { status: "paid", payment: pay.id };
  if (!TOKEN) return { status: "pending" };

  const res = await bc(`/transactions?order_number=${encodeURIComponent(order)}`);
  const list: Record<string, unknown>[] = Array.isArray(res?.data) ? res.data : [];
  const mine = list.filter((t) => String(t.order_number ?? "") === order);
  const ok = mine.find((t) => Number(t.status) === 3);
  if (ok) {
    const paidAmt = Number(ok.amount ?? 0);
    if (paidAmt + 0.009 < Number(pay.amount)) {
      console.error("Jumlah tidak sepadan", order, paidAmt, pay.amount);
      return { status: "mismatch" };
    }
    const refno = String(ok.exchange_reference_number || ok.id || order);
    await admin.from("fees").update({ status: "dibayar", paid_on: klToday(), paid_via: "online", reference: `Bayarcash ${refno}` })
      .in("id", pay.fee_ids).neq("status", "dibayar");
    await admin.from("fee_payments").update({ status: "paid", refno, paid_at: new Date().toISOString() })
      .eq("id", pay.id).eq("status", "pending");
    return { status: "paid", payment: pay.id };
  }
  // 2 tidak berjaya, 4 dibatalkan, 5 ditinggalkan
  if (mine.length && mine.every((t) => [2, 4, 5].includes(Number(t.status)))) {
    await admin.from("fee_payments").update({ status: "failed" }).eq("id", pay.id).eq("status", "pending");
    return { status: "failed" };
  }
  return { status: "pending" };
}

type Fee = { id: string; student_id: string; period: string; amount: number; status: string; fee_type: string | null };

async function makePayment(req: Request, fees: Fee[], payRow: Record<string, unknown>, channel: number,
  who: { name: string; email: string; phone: string; returnUrl: (order: string) => string }) {
  const ids = fees.map((f) => f.id);
  const amount = round2(fees.reduce((t, f) => t + Number(f.amount), 0));
  const order = "AF" + crypto.randomUUID().replace(/-/g, "").slice(0, 28).toUpperCase(); // had 30 aksara

  const { data: pay, error: e2 } = await admin.from("fee_payments")
    .insert({ ...payRow, fee_ids: ids, amount, bill_code: order, provider: "bayarcash", channel }).select("id").single();
  if (e2 || !pay) { console.error(e2); return json(req, { error: "Gagal menyediakan bayaran." }, 500); }

  const fields = {
    payment_channel: String(channel),
    order_number: order,
    amount: amount.toFixed(2),
    payer_name: (who.name || "Ibu bapa").slice(0, 150),
    payer_email: (who.email || CENTRE_EMAIL).slice(0, 250),
  };
  const body: Record<string, unknown> = {
    portal_key: PORTAL,
    ...fields,
    payment_channel: channel,
    payer_telephone_number: (who.phone.replace(/\D/g, "") || CENTRE_PHONE).slice(0, 20),
    return_url: who.returnUrl(order),
    callback_url: `${SUPABASE_URL}/functions/v1/bayarcash`,
  };
  if (SECRET) body.checksum = await checksumOf(fields);
  try {
    const r = await bc("/payment-intents", { method: "POST", body: JSON.stringify(body), headers: { "Idempotency-Key": pay.id } });
    const url = String(r?.url ?? "");
    if (!/^https:\/\//.test(url)) throw Object.assign(new Error("Tiada URL"), { body: r });
    await admin.from("fee_payments").update({ pay_url: url, refno: r?.id ? String(r.id) : null }).eq("id", pay.id);
    return json(req, { url, order });
  } catch (e) {
    console.error("payment-intents gagal", (e as any)?.status, JSON.stringify((e as any)?.body ?? String(e)).slice(0, 500));
    await admin.from("fee_payments").update({ status: "failed" }).eq("id", pay.id);
    const s = (e as any)?.status;
    const msg = s === 401 ? "Kunci Bayarcash tidak sah. Sila hubungi pihak pusat."
      : s === 422 ? "Saluran bayaran ini belum dibuka untuk pusat. Sila pilih cara lain atau hubungi pihak pusat."
      : "Gagal menyediakan bayaran Bayarcash. Sila cuba lagi sebentar lagi.";
    return json(req, { error: msg }, 502);
  }
}

// Guna semula bayaran yang sama jika baru dicipta (elak berganda bila ditekan dua kali)
async function reuse(filter: Record<string, string>, ids: string[], amount: number, channel: number) {
  let q = admin.from("fee_payments").select("*").eq("status", "pending").eq("provider", "bayarcash").eq("channel", channel)
    .gte("created_at", new Date(Date.now() - 30 * 60 * 1000).toISOString()).order("created_at", { ascending: false }).limit(5);
  for (const [k, v] of Object.entries(filter)) q = q.eq(k, v);
  const { data } = await q;
  const key = [...ids].sort().join();
  return data?.find((p) => p.pay_url && [...p.fee_ids].sort().join() === key && Number(p.amount) === amount);
}

async function createForParent(req: Request, userId: string, feeIds: string[], channel: number) {
  const t = await tetapan();
  if (!t.online) return json(req, { error: "Bayaran online belum diaktifkan oleh pihak pusat." }, 400);
  if (!READY) return json(req, { error: "Bayaran online belum disediakan sepenuhnya. Sila hubungi pihak pusat." }, 503);
  if (!t.channels.includes(channel)) channel = t.channels[0];

  const ids = [...new Set(feeIds)].slice(0, 24);
  if (!ids.length) return json(req, { error: "Tiada yuran dipilih." }, 400);
  const { data: fees, error } = await admin.from("fees").select("id,student_id,period,amount,status,fee_type").in("id", ids);
  if (error || !fees || fees.length !== ids.length) return json(req, { error: "Yuran tidak ditemui." }, 404);
  if (fees.some((f) => f.status !== "belum_bayar")) return json(req, { error: "Sebahagian yuran ini sudah dibayar atau tidak dikenakan. Sila muat semula halaman." }, 409);

  const sids = [...new Set(fees.map((f) => f.student_id))];
  const { data: links } = await admin.from("student_guardians").select("student_id").eq("guardian_id", userId).in("student_id", sids);
  if ((links?.length ?? 0) !== sids.length) return json(req, { error: "Anda hanya boleh membayar yuran anak sendiri." }, 403);

  const amount = round2(fees.reduce((s, f) => s + Number(f.amount), 0));
  if (amount < 1) return json(req, { error: "Jumlah minimum bayaran online ialah RM1.00." }, 400);
  const same = await reuse({ payer_id: userId }, ids, amount, channel);
  if (same) return json(req, { url: same.pay_url, order: same.bill_code, reused: true });

  const { data: prof } = await admin.from("profiles").select("full_name,email,phone").eq("id", userId).single();
  return await makePayment(req, fees as Fee[], { payer_id: userId }, channel, {
    name: prof?.full_name || "Ibu bapa", email: prof?.email || "", phone: String(prof?.phone ?? ""),
    returnUrl: (o) => `${SITE}/ibubapa/?bayar=1&o=${o}`,
  });
}

/* ---------- Pautan bayaran keluarga (tanpa log masuk) ---------- */
async function linkOf(token: string) {
  if (!/^[A-Za-z0-9_-]{20,40}$/.test(token)) return null;
  const { data } = await admin.from("family_pay_links").select("id,student_ids,expires_at,revoked").eq("token", token).maybeSingle();
  if (!data || data.revoked || new Date(data.expires_at).getTime() < Date.now()) return null;
  return data as { id: string; student_ids: string[] };
}
async function owedFees(sids: string[]) {
  const { data } = await admin.from("fees").select("id,student_id,period,amount,status,fee_type")
    .in("student_id", sids).eq("status", "belum_bayar").gt("amount", 0).order("period");
  return (data ?? []) as Fee[];
}
const feeLabel = (f: Fee) => {
  if (f.fee_type === "pendaftaran") return "Yuran pendaftaran";
  const d = new Date(f.period + "T00:00:00");
  return `Yuran ${MONTHS[d.getMonth()]} ${d.getFullYear()}`;
};

async function publicAction(req: Request, body: Record<string, unknown>) {
  const token = String(body.token ?? "");
  const link = await linkOf(token);
  if (!link) return json(req, { error: "Pautan bayaran tidak sah atau telah tamat tempoh. Sila hubungi pihak pusat untuk pautan baharu." }, 404);
  const { data: studs } = await admin.from("students").select("id,full_name,parent_name,parent_phone").in("id", link.student_ids);
  const short = (n: string) => { const w = n.split(/\s+/); const i = w.findIndex((x, j) => j > 0 && /^(bin|binti|bt|b\.|a\/l|a\/p)$/i.test(x)); return (i > 0 ? w.slice(0, i) : w.slice(0, 3)).join(" "); };
  const nameOf = new Map((studs ?? []).map((s) => [s.id, short(s.full_name)]));
  const t = await tetapan();

  if (body.action === "public_info") {
    const fees = await owedFees(link.student_ids);
    return json(req, {
      kids: link.student_ids.map((id) => nameOf.get(id)).filter(Boolean),
      fees: fees.map((f) => ({ label: feeLabel(f), kid: nameOf.get(f.student_id) ?? "", amount: Number(f.amount) })),
      total: round2(fees.reduce((s, f) => s + Number(f.amount), 0)),
      online: t.online && READY,
      channels: t.channels,
    });
  }
  if (body.action === "public_create") {
    if (!t.online) return json(req, { error: "Bayaran online belum diaktifkan oleh pihak pusat." }, 400);
    if (!READY) return json(req, { error: "Bayaran online belum disediakan sepenuhnya. Sila hubungi pihak pusat." }, 503);
    let channel = Number(body.channel); if (!t.channels.includes(channel)) channel = t.channels[0];
    const fees = (await owedFees(link.student_ids)).slice(0, 24);
    if (!fees.length) return json(req, { error: "Tiada tunggakan. Semua yuran telah dibayar." }, 409);
    const amount = round2(fees.reduce((s, f) => s + Number(f.amount), 0));
    if (amount < 1) return json(req, { error: "Jumlah minimum bayaran online ialah RM1.00." }, 400);
    const same = await reuse({ link_id: link.id }, fees.map((f) => f.id), amount, channel);
    if (same) return json(req, { url: same.pay_url, order: same.bill_code, reused: true });
    const st = (studs ?? []).find((s) => s.parent_phone) ?? (studs ?? [])[0];
    return await makePayment(req, fees, { payer_id: null, link_id: link.id }, channel, {
      name: st?.parent_name || "Ibu bapa", email: "", phone: String(st?.parent_phone ?? ""),
      returnUrl: (o) => `${SITE}/bayar/?t=${encodeURIComponent(token)}&o=${o}`,
    });
  }
  if (body.action === "public_verify") {
    const order = String(body.order ?? "");
    const { data: pay } = await admin.from("fee_payments").select("link_id").eq("bill_code", order).maybeSingle();
    if (!pay || pay.link_id !== link.id) return json(req, { error: "Bayaran tidak ditemui." }, 404);
    return json(req, await settle(order));
  }
  return json(req, { error: "Tindakan tidak sah." }, 400);
}

async function callback(req: Request) {
  const type = req.headers.get("content-type") ?? "";
  const data: Record<string, string> = {};
  if (type.includes("application/json")) {
    const j = await req.json().catch(() => ({}));
    for (const [k, v] of Object.entries(j ?? {})) data[k] = v == null ? "" : String(v);
  } else {
    const form = await req.formData();
    form.forEach((v, k) => { data[k] = String(v); });
  }
  const order = data.order_number ?? "";
  if (!order) return new Response("OK", { status: 200 }); // pre-transaction callback dsb.
  if (SECRET && data.record_type === "transaction") {
    const fields: Record<string, string> = {};
    for (const f of CALLBACK_FIELDS) fields[f] = data[f] ?? "";
    const want = await checksumOf(fields);
    if (!safeEq(want, String(data.checksum ?? "").toLowerCase())) {
      console.error("Checksum callback tidak sah", order);
      return new Response("Invalid checksum", { status: 403 });
    }
  }
  // Walau checksum sah, status tetap disahkan terus dengan API Bayarcash
  await settle(order);
  return new Response("OK", { status: 200 });
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors(req) });
  if (req.method !== "POST") return json(req, { error: "Kaedah tidak dibenarkan" }, 405);
  try {
    const type = req.headers.get("content-type") ?? "";
    const isApp = type.includes("application/json") && req.headers.has("apikey");
    if (!isApp) return await callback(req);

    const body = await req.json();
    if (typeof body?.action === "string" && body.action.startsWith("public_")) return await publicAction(req, body);
    const jwt = (req.headers.get("Authorization") ?? "").replace(/^Bearer\s+/i, "");
    const { data: { user } } = jwt ? await admin.auth.getUser(jwt) : { data: { user: null } };
    if (!user) return json(req, { error: "Sila log masuk semula." }, 401);

    if (body.action === "config") {
      const { data: p } = await admin.from("profiles").select("role").eq("id", user.id).single();
      if (p?.role !== "admin") return json(req, { error: "Tiada kebenaran." }, 403);
      return json(req, { token: !!TOKEN, secret: !!SECRET, portal: !!PORTAL, sandbox: SANDBOX, ready: READY });
    }
    if (body.action === "create") {
      return await createForParent(req, user.id, Array.isArray(body.fee_ids) ? body.fee_ids.map(String) : [], Number(body.channel));
    }
    if (body.action === "verify") {
      const order = String(body.order ?? "");
      const { data: pay } = await admin.from("fee_payments").select("payer_id").eq("bill_code", order).maybeSingle();
      if (!pay || pay.payer_id !== user.id) return json(req, { error: "Bayaran tidak ditemui." }, 404);
      return json(req, await settle(order));
    }
    return json(req, { error: "Tindakan tidak sah." }, 400);
  } catch (e) {
    console.error(e);
    return json(req, { error: "Ralat pelayan. Sila cuba lagi." }, 500);
  }
});
