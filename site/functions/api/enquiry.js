// Cloudflare Pages Function: POST /api/enquiry
// Validates the enquiry, then (if configured):
//   - stores it in the ENQUIRIES KV namespace binding
//   - forwards it as JSON to ENQUIRY_WEBHOOK_URL (CRM, Zapier/Make, Slack, email relay)
// Configure bindings/variables in the Cloudflare Pages project settings.

const TYPES = new Set(['project', 'upgrade', 'energy', 'service', 'support', 'switchboard']);
const clean = (v, max = 2000) => String(v ?? '').replace(/[\u0000-\u001f\u007f]/g, ' ').trim().slice(0, max);

export async function onRequestPost({ request, env }) {
  let body;
  try {
    const ct = request.headers.get('content-type') || '';
    body = ct.includes('application/json') ? await request.json() : Object.fromEntries(await request.formData());
  } catch {
    return json({ ok: false, error: 'Invalid request' }, 400);
  }

  // honeypot: bots fill hidden fields; pretend success
  if (clean(body.website)) return json({ ok: true });

  const enquiry = {
    type: TYPES.has(body.type) ? body.type : 'project',
    name: clean(body.name, 120),
    company: clean(body.company, 160),
    email: clean(body.email, 200),
    phone: clean(body.phone, 40),
    region: clean(body.region, 60),
    site: clean(body.site, 240),
    message: clean(body.message, 5000),
    receivedAt: new Date().toISOString(),
    source: 'website',
  };

  if (!enquiry.name || !enquiry.message || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(enquiry.email)) {
    return json({ ok: false, error: 'Missing required fields' }, 422);
  }

  const tasks = [];
  if (env.ENQUIRIES) {
    const key = `enquiry:${enquiry.receivedAt}:${crypto.randomUUID()}`;
    tasks.push(env.ENQUIRIES.put(key, JSON.stringify(enquiry)));
  }
  if (env.ENQUIRY_WEBHOOK_URL) {
    tasks.push(fetch(env.ENQUIRY_WEBHOOK_URL, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(enquiry),
    }).then((r) => { if (!r.ok) throw new Error(`webhook ${r.status}`); }));
  }
  if (!tasks.length) {
    // Nothing configured to receive the enquiry: fail so the page offers email instead.
    return json({ ok: false, error: 'Enquiry delivery not configured' }, 503);
  }

  try {
    await Promise.all(tasks);
  } catch {
    return json({ ok: false, error: 'Delivery failed' }, 502);
  }
  return json({ ok: true });
}

export function onRequest() {
  return json({ ok: false, error: 'Method not allowed' }, 405);
}

function json(data, status = 200) {
  return new Response(JSON.stringify(data), { status, headers: { 'content-type': 'application/json', 'cache-control': 'no-store' } });
}
