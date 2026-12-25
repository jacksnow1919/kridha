// Kridha Cash Wave: serves static pages from /public and stores loan
// applications in the LEADS KV namespace.

const json = (obj, status = 200) =>
  new Response(JSON.stringify(obj), {
    status,
    headers: { "Content-Type": "application/json", "Cache-Control": "no-store" },
  });

const clean = (v, max) => String(v ?? "").replace(/[<>]/g, "").trim().slice(0, max);

async function handleApply(request, env) {
  let d;
  try {
    d = await request.json();
  } catch {
    return json({ error: "Invalid request" }, 400);
  }
  if (d.website) return json({ ok: true, ref: "KCW" + Date.now().toString(36).toUpperCase() }); // honeypot

  const lead = {
    name: clean(d.name, 80),
    phone: clean(d.phone, 10).replace(/\D/g, ""),
    email: clean(d.email, 120),
    city: clean(d.city, 60),
    employment: clean(d.employment, 30),
    income: clean(d.income, 9).replace(/\D/g, ""),
    amount: clean(d.amount, 7).replace(/\D/g, ""),
    purpose: clean(d.purpose, 30),
    consent: d.consent === true,
  };

  if (lead.name.length < 2) return json({ error: "Please enter your full name" }, 400);
  if (!/^[6-9]\d{9}$/.test(lead.phone)) return json({ error: "Invalid mobile number" }, 400);
  if (!lead.city || !lead.employment || !lead.income) return json({ error: "Please fill all required fields" }, 400);
  const amt = Number(lead.amount);
  if (!(amt >= 10000 && amt <= 500000)) return json({ error: "Loan amount must be between ₹10,000 and ₹5,00,000" }, 400);
  if (!lead.consent) return json({ error: "Consent is required" }, 400);

  // simple rate limit: one application per phone per 10 minutes
  const lockKey = "lock:" + lead.phone;
  if (await env.LEADS.get(lockKey)) {
    return json({ error: "We already have your request. Our team will call you soon" }, 429);
  }

  const now = new Date();
  const ref = "KCW" + now.getTime().toString(36).toUpperCase();
  const record = {
    ...lead,
    ref,
    submitted_at: now.toISOString(),
    ip_country: request.cf?.country || null,
    user_agent: clean(request.headers.get("user-agent"), 200),
  };

  await env.LEADS.put(`lead:${now.toISOString()}:${ref}`, JSON.stringify(record));
  await env.LEADS.put(lockKey, "1", { expirationTtl: 600 });
  return json({ ok: true, ref });
}

async function handleContact(request, env) {
  let d;
  try {
    d = await request.json();
  } catch {
    return json({ error: "Invalid request" }, 400);
  }
  if (d.website) return json({ ok: true, ref: "KCM" + Date.now().toString(36).toUpperCase() }); // honeypot

  const msg = {
    name: clean(d.name, 80),
    phone: clean(d.phone, 10).replace(/\D/g, ""),
    email: clean(d.email, 120),
    topic: clean(d.topic, 40),
    app_ref: clean(d.ref, 20),
    message: clean(d.message, 1500),
    consent: d.consent === true,
  };

  if (msg.name.length < 2) return json({ error: "Please enter your full name" }, 400);
  if (!/^[6-9]\d{9}$/.test(msg.phone)) return json({ error: "Invalid mobile number" }, 400);
  if (msg.message.length < 5) return json({ error: "Please write your message" }, 400);
  if (!msg.consent) return json({ error: "Consent is required" }, 400);

  const lockKey = "clock:" + msg.phone;
  if (await env.LEADS.get(lockKey)) {
    return json({ error: "We already have your message. Please wait a few minutes before sending another" }, 429);
  }

  const now = new Date();
  const ref = "KCM" + now.getTime().toString(36).toUpperCase();
  await env.LEADS.put(
    `contact:${now.toISOString()}:${ref}`,
    JSON.stringify({ ...msg, ref, submitted_at: now.toISOString(), ip_country: request.cf?.country || null })
  );
  await env.LEADS.put(lockKey, "1", { expirationTtl: 300 });
  return json({ ok: true, ref });
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);

    // canonical host: redirect www to apex
    if (url.hostname === "www.kridhacashwave.com") {
      url.hostname = "kridhacashwave.com";
      return Response.redirect(url.toString(), 301);
    }

    if (url.pathname === "/api/apply") {
      if (request.method !== "POST") return json({ error: "Method not allowed" }, 405);
      return handleApply(request, env);
    }

    if (url.pathname === "/api/contact") {
      if (request.method !== "POST") return json({ error: "Method not allowed" }, 405);
      return handleContact(request, env);
    }

    const res = await env.ASSETS.fetch(request);
    const out = new Response(res.body, res);
    out.headers.set("X-Content-Type-Options", "nosniff");
    out.headers.set("Referrer-Policy", "strict-origin-when-cross-origin");
    out.headers.set("X-Frame-Options", "DENY");
    out.headers.set("Strict-Transport-Security", "max-age=31536000");
    return out;
  },
};
