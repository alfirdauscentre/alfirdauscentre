// Bayaran yuran online melalui ToyyibPay.
//
//  POST JSON {action:"create", fee_ids:[...]}   (ibu bapa log masuk)  -> cipta bil, pulangkan URL bayaran
//  POST JSON {action:"verify", bill_code:"..."} (ibu bapa log masuk)  -> semak status & tanda yuran
//  POST JSON {action:"public_info"|"public_create"|"public_verify", token, bill_code?}
//        (tanpa log masuk) pautan keluarga rahsia dari mesej WhatsApp -> satu bil untuk semua anak
//  POST form (callback dari ToyyibPay: billcode, status, refno, ...)   -> semak status & tanda yuran
//
// Yuran hanya ditanda "dibayar" selepas status bil disahkan terus dengan pelayan ToyyibPay
// (getBillTransactions). Data callback sahaja tidak dipercayai.
//
// Rahsia (tetapkan di Supabase > Edge Functions > Secrets):
//   TOYYIBPAY_SECRET    User Secret Key ToyyibPay
//   TOYYIBPAY_CATEGORY  Category Code
//   TOYYIBPAY_SANDBOX   "1" untuk ujian di dev.toyyibpay.com (kosongkan untuk sebenar)
import { createClient } from "npm:@supabase/supabase-js@2.45.4";

const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
const SERVICE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const SECRET = Deno.env.get("TOYYIBPAY_SECRET") ?? "";
const CATEGORY = Deno.env.get("TOYYIBPAY_CATEGORY") ?? "";
const SANDBOX = (Deno.env.get("TOYYIBPAY_SANDBOX") ?? "") === "1";
const BASE = SANDBOX ? "https://dev.toyyibpay.com" : "https://toyyibpay.com";
const SITE = "https://alfirdauscentre.com";
const CENTRE_PHONE = "0102427232";
const ALLOWED_ORIGINS = [SITE, "https://www.alfirdauscentre.com", "https://alfirdauscentre.github.io"];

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
// ToyyibPay hanya menerima huruf, nombor, ruang dan garis bawah dalam nama/keterangan bil
const clean = (s: string, max: number) => s.replace(/[^A-Za-z0-9 _]/g, " ").replace(/\s+/g, " ").trim().slice(0, max);
const MONTHS = ["Januari", "Februari", "Mac", "April", "Mei", "Jun", "Julai", "Ogos", "September", "Oktober", "November", "Disember"];

async function tp(path: string, params: Record<string, string>) {
  const res = await fetch(`${BASE}/index.php/api/${path}`, { method: "POST", body: new URLSearchParams(params) });
  const text = await res.text();
  try { return JSON.parse(text); } catch { throw new Error(`ToyyibPay: ${text.slice(0, 200)}`); }
}

// Semak status bil dengan ToyyibPay dan tanda yuran jika berjaya. Selamat dipanggil berulang kali.
async function settle(billCode: string) {
  const { data: pay } = await admin.from("fee_payments").select("*").eq("bill_code", billCode).maybeSingle();
  if (!pay) return { status: "unknown" };
  if (pay.status === "paid") return { status: "paid", payment: pay.id };

  const txs = await tp("getBillTransactions", { billCode });
  const list = Array.isArray(txs) ? txs : [];
  const ok = list.find((t: Record<string, string>) => String(t.billpaymentStatus) === "1");
  if (ok) {
    const paidAmt = Number(ok.billpaymentAmount ?? 0);
    if (paidAmt + 0.009 < Number(pay.amount)) {
      console.error("Jumlah tidak sepadan", billCode, paidAmt, pay.amount);
      return { status: "mismatch" };
    }
    const ref = `ToyyibPay ${ok.billpaymentInvoiceNo ?? billCode}`;
    await admin.from("fees").update({ status: "dibayar", paid_on: klToday(), paid_via: "online", reference: ref })
      .in("id", pay.fee_ids).neq("status", "dibayar");
    await admin.from("fee_payments").update({ status: "paid", refno: ok.billpaymentInvoiceNo ?? null, paid_at: new Date().toISOString() })
      .eq("id", pay.id).eq("status", "pending");
    return { status: "paid", payment: pay.id };
  }
  const failed = list.length > 0 && list.every((t: Record<string, string>) => String(t.billpaymentStatus) === "3");
  if (failed) {
    await admin.from("fee_payments").update({ status: "failed" }).eq("id", pay.id).eq("status", "pending");
    return { status: "failed" };
  }
  return { status: "pending" };
}

async function createBill(req: Request, userId: string, feeIds: string[]) {
  const { data: setting } = await admin.from("site_content").select("data").eq("key", "tetapan").maybeSingle();
  if (!setting?.data?.online_pay) return json(req, { error: "Bayaran online belum diaktifkan oleh pihak pusat." }, 400);
  if (!SECRET || !CATEGORY) return json(req, { error: "Bayaran online belum disediakan sepenuhnya. Sila hubungi pihak pusat." }, 503);

  const ids = [...new Set(feeIds)].slice(0, 24);
  if (!ids.length) return json(req, { error: "Tiada yuran dipilih." }, 400);

  const { data: fees, error } = await admin.from("fees").select("id,student_id,period,amount,status,fee_type").in("id", ids);
  if (error || !fees || fees.length !== ids.length) return json(req, { error: "Yuran tidak ditemui." }, 404);
  if (fees.some((f) => f.status === "dibayar")) return json(req, { error: "Sebahagian yuran ini sudah dibayar. Sila muat semula halaman." }, 409);

  // Mesti penjaga kepada setiap pelajar yang terlibat
  const sids = [...new Set(fees.map((f) => f.student_id))];
  const { data: links } = await admin.from("student_guardians").select("student_id").eq("guardian_id", userId).in("student_id", sids);
  if ((links?.length ?? 0) !== sids.length) return json(req, { error: "Anda hanya boleh membayar yuran anak sendiri." }, 403);

  const amount = Math.round(fees.reduce((t, f) => t + Number(f.amount), 0) * 100) / 100;
  if (amount <= 0) return json(req, { error: "Jumlah yuran tidak sah." }, 400);

  // Guna semula bil yang sama jika baru dicipta (elak bil berganda bila ibu bapa tekan dua kali)
  const sorted = [...ids].sort();
  const { data: recent } = await admin.from("fee_payments").select("*").eq("payer_id", userId).eq("status", "pending")
    .gte("created_at", new Date(Date.now() - 30 * 60 * 1000).toISOString()).order("created_at", { ascending: false }).limit(5);
  const same = recent?.find((p) => p.bill_code && [...p.fee_ids].sort().join() === sorted.join() && Number(p.amount) === amount);
  if (same) return json(req, { url: `${BASE}/${same.bill_code}`, bill_code: same.bill_code, reused: true });

  const { data: prof } = await admin.from("profiles").select("full_name,email,phone").eq("id", userId).single();
  return await makeBill(req, fees, sids, { payer_id: userId }, {
    name: prof?.full_name || "Ibu bapa", email: prof?.email || "", phone: String(prof?.phone ?? ""),
    returnUrl: `${SITE}/ibubapa/?bayar=1`,
  });
}

type Fee = { id: string; student_id: string; period: string; amount: number; status: string; fee_type: string | null };

async function makeBill(req: Request, fees: Fee[], sids: string[], payRow: Record<string, unknown>,
  who: { name: string; email: string; phone: string; returnUrl: string }) {
  const ids = fees.map((f) => f.id);
  const amount = Math.round(fees.reduce((t, f) => t + Number(f.amount), 0) * 100) / 100;
  const { data: studs } = await admin.from("students").select("id,full_name").in("id", sids);
  const kid = (studs ?? []).map((s) => s.full_name.split(" ").slice(0, 2).join(" ")).join(" dan ");
  const months = [...new Set(fees.map((f) => {
    if (f.fee_type === "pendaftaran") return "Pendaftaran";
    const d = new Date(f.period + "T00:00:00");
    return `${MONTHS[d.getMonth()]} ${d.getFullYear()}`;
  }))].join(" ");

  const { data: pay, error: e2 } = await admin.from("fee_payments").insert({ ...payRow, fee_ids: ids, amount }).select("id").single();
  if (e2 || !pay) return json(req, { error: "Gagal menyediakan bayaran." }, 500);

  const phone = who.phone.replace(/\D/g, "") || CENTRE_PHONE;
  const res = await tp("createBill", {
    userSecretKey: SECRET,
    categoryCode: CATEGORY,
    billName: clean("Yuran Al Firdaus", 30),
    billDescription: clean(`Yuran ${months} ${kid}`, 100) || "Yuran pengajian",
    billPriceSetting: "1",
    billPayorInfo: "1",
    billAmount: String(Math.round(amount * 100)), // dalam sen
    billReturnUrl: who.returnUrl,
    billCallbackUrl: `${SUPABASE_URL}/functions/v1/toyyibpay`,
    billExternalReferenceNo: pay.id,
    billTo: clean(who.name || "Ibu bapa", 60) || "Ibu bapa",
    billEmail: who.email || "alfirdauslearningkb@gmail.com",
    billPhone: phone,
    billSplitPayment: "0",
    billSplitPaymentArgs: "",
    billPaymentChannel: "0", // FPX sahaja (kos paling rendah)
    billContentEmail: "Terima kasih. Bayaran yuran anda telah diterima oleh Al Firdaus Learning Centre.",
    billChargeToCustomer: "", // kosong = caj ditanggung pusat
    billExpiryDays: "3",
  });
  const code = Array.isArray(res) ? res[0]?.BillCode : undefined;
  if (!code) {
    console.error("createBill gagal", res);
    await admin.from("fee_payments").update({ status: "failed" }).eq("id", pay.id);
    return json(req, { error: "Gagal mencipta bil ToyyibPay. Sila cuba lagi atau hubungi pihak pusat." }, 502);
  }
  await admin.from("fee_payments").update({ bill_code: code }).eq("id", pay.id);
  return json(req, { url: `${BASE}/${code}`, bill_code: code });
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
    .in("student_id", sids).neq("status", "dibayar").gt("amount", 0).order("period");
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

  if (body.action === "public_info") {
    const { data: setting } = await admin.from("site_content").select("data").eq("key", "tetapan").maybeSingle();
    const fees = await owedFees(link.student_ids);
    return json(req, {
      kids: link.student_ids.map((id) => nameOf.get(id)).filter(Boolean),
      fees: fees.map((f) => ({ label: feeLabel(f), kid: nameOf.get(f.student_id) ?? "", amount: Number(f.amount) })),
      total: Math.round(fees.reduce((t, f) => t + Number(f.amount), 0) * 100) / 100,
      online: !!setting?.data?.online_pay && !!SECRET && !!CATEGORY,
    });
  }
  if (body.action === "public_create") {
    const { data: setting } = await admin.from("site_content").select("data").eq("key", "tetapan").maybeSingle();
    if (!setting?.data?.online_pay) return json(req, { error: "Bayaran online belum diaktifkan oleh pihak pusat." }, 400);
    if (!SECRET || !CATEGORY) return json(req, { error: "Bayaran online belum disediakan sepenuhnya. Sila hubungi pihak pusat." }, 503);
    const fees = (await owedFees(link.student_ids)).slice(0, 24);
    if (!fees.length) return json(req, { error: "Tiada tunggakan. Semua yuran telah dibayar." }, 409);
    const ids = fees.map((f) => f.id).sort().join();
    const amount = Math.round(fees.reduce((t, f) => t + Number(f.amount), 0) * 100) / 100;
    const { data: recent } = await admin.from("fee_payments").select("*").eq("link_id", link.id).eq("status", "pending")
      .gte("created_at", new Date(Date.now() - 30 * 60 * 1000).toISOString()).order("created_at", { ascending: false }).limit(5);
    const same = recent?.find((p) => p.bill_code && [...p.fee_ids].sort().join() === ids && Number(p.amount) === amount);
    if (same) return json(req, { url: `${BASE}/${same.bill_code}`, bill_code: same.bill_code, reused: true });
    const st = (studs ?? []).find((s) => s.parent_phone) ?? (studs ?? [])[0];
    return await makeBill(req, fees, [...new Set(fees.map((f) => f.student_id))], { payer_id: null, link_id: link.id }, {
      name: st?.parent_name || "Ibu bapa", email: "", phone: String(st?.parent_phone ?? ""),
      returnUrl: `${SITE}/bayar/?t=${encodeURIComponent(token)}&r=1`, // param kedua: ToyyibPay mungkin tambah "?" sendiri
    });
  }
  if (body.action === "public_verify") {
    const billCode = String(body.bill_code ?? "");
    const { data: pay } = await admin.from("fee_payments").select("link_id").eq("bill_code", billCode).maybeSingle();
    if (!pay || pay.link_id !== link.id) return json(req, { error: "Bayaran tidak ditemui." }, 404);
    return json(req, await settle(billCode));
  }
  return json(req, { error: "Tindakan tidak sah." }, 400);
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors(req) });
  if (req.method !== "POST") return json(req, { error: "Kaedah tidak dibenarkan" }, 405);

  const type = req.headers.get("content-type") ?? "";
  try {
    // Callback pelayan ke pelayan daripada ToyyibPay
    if (!type.includes("application/json")) {
      const form = await req.formData();
      const billCode = String(form.get("billcode") ?? "");
      if (billCode) await settle(billCode);
      return new Response("OK", { status: 200 });
    }

    const body = await req.json();
    if (typeof body?.action === "string" && body.action.startsWith("public_")) return await publicAction(req, body);
    const jwt = (req.headers.get("Authorization") ?? "").replace(/^Bearer\s+/i, "");
    const { data: { user } } = jwt ? await admin.auth.getUser(jwt) : { data: { user: null } };
    if (!user) return json(req, { error: "Sila log masuk semula." }, 401);

    if (body.action === "create") return await createBill(req, user.id, Array.isArray(body.fee_ids) ? body.fee_ids.map(String) : []);
    if (body.action === "verify") {
      const billCode = String(body.bill_code ?? "");
      const { data: pay } = await admin.from("fee_payments").select("payer_id").eq("bill_code", billCode).maybeSingle();
      if (!pay || pay.payer_id !== user.id) return json(req, { error: "Bayaran tidak ditemui." }, 404);
      return json(req, await settle(billCode));
    }
    return json(req, { error: "Tindakan tidak sah." }, 400);
  } catch (e) {
    console.error(e);
    return json(req, { error: "Ralat pelayan. Sila cuba lagi." }, 500);
  }
});
