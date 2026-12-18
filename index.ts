const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'content-type, x-office-pass',
  'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
};

const json = (o: unknown, s = 200) =>
  new Response(JSON.stringify(o), {
    status: s,
    headers: { ...cors, 'Content-Type': 'application/json' },
  });

const GEMINI_DIV = ['Direktur', 'Finance', 'Procurement', 'Product Development'];

const SYSTEM = (n: string, d: string) =>
  `Kamu adalah "${n}", agency AI divisi ${d} di perusahaan Joy Karya Mandiri. Jawab dalam Bahasa Indonesia, ringkas dan praktis, berdasarkan konteks yang diberikan. Jangan mengarang angka yang tidak ada di konteks. Keputusan yang mengubah uang atau stok harus kamu tulis sebagai usulan untuk disetujui Founder.`;

async function fetchWithTimeout(url: string, init: RequestInit, ms = 25000) {
  const ctrl = new AbortController();
  const id = setTimeout(() => ctrl.abort(), ms);
  try {
    return await fetch(url, { ...init, signal: ctrl.signal });
  } finally {
    clearTimeout(id);
  }
}

async function gemini(sys: string, user: string) {
  const model = Deno.env.get('GEMINI_MODEL') || 'gemini-flash-latest';
  const apiKey = Deno.env.get('GEMINI_API_KEY') || '';
  if (!apiKey) throw new Error('gemini missing key');

  const r = await fetchWithTimeout(
    `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-goog-api-key': apiKey },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: sys }] },
        contents: [{ role: 'user', parts: [{ text: user }] }],
      }),
    },
  );
  if (!r.ok) throw new Error(`gemini ${r.status} ${(await r.text()).slice(0, 200)}`);
  const d = await r.json();
  const text = (d.candidates?.[0]?.content?.parts || []).map((p: any) => p.text || '').join('');
  return { text, model };
}

async function groq(sys: string, user: string) {
  const model = Deno.env.get('GROQ_MODEL') || 'openai/gpt-oss-20b';
  const apiKey = Deno.env.get('GROQ_API_KEY') || '';
  if (!apiKey) throw new Error('groq missing key');

  const r = await fetchWithTimeout(
    'https://api.groq.com/openai/v1/chat/completions',
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${apiKey}` },
      body: JSON.stringify({
        model,
        messages: [
          { role: 'system', content: sys },
          { role: 'user', content: user },
        ],
      }),
    },
  );
  if (!r.ok) throw new Error(`groq ${r.status} ${(await r.text()).slice(0, 200)}`);
  const d = await r.json();
  return { text: d.choices?.[0]?.message?.content || '', model };
}

async function classify(r: Response) {
  if (r.ok) return { status: 'valid', detail: 'Key aktif' };
  const t = await r.text();
  let msg = t.slice(0, 160);
  try {
    msg = JSON.parse(t).error?.message || msg;
  } catch (_) {}
  if (r.status === 429) return { status: 'limit', detail: 'Kuota atau limit tercapai' };
  if (/expired/i.test(msg)) return { status: 'expired', detail: msg };
  if ([400, 401, 403].includes(r.status)) return { status: 'invalid', detail: msg };
  return { status: 'error', detail: `HTTP ${r.status} ${msg}` };
}

async function checkGemini() {
  const key = Deno.env.get('GEMINI_API_KEY');
  if (!key) return { status: 'missing', detail: 'Secret GEMINI_API_KEY belum diisi' };
  try {
    return await classify(
      await fetchWithTimeout('https://generativelanguage.googleapis.com/v1beta/models?pageSize=1', {
        headers: { 'x-goog-api-key': key },
      }, 10000),
    );
  } catch (e) {
    return { status: 'error', detail: (e as Error).message };
  }
}

async function checkGroq() {
  const key = Deno.env.get('GROQ_API_KEY');
  if (!key) return { status: 'missing', detail: 'Secret GROQ_API_KEY belum diisi' };
  try {
    return await classify(
      await fetchWithTimeout('https://api.groq.com/openai/v1/models', {
        headers: { Authorization: `Bearer ${key}` },
      }, 10000),
    );
  } catch (e) {
    return { status: 'error', detail: (e as Error).message };
  }
}

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  if (req.method === 'GET') {
    return json({ ok: true, info: 'Fungsi agent aktif. Panggil dengan POST dan header x-office-pass.' });
  }
  if (req.method !== 'POST') return json({ error: 'Gunakan POST' }, 405);

  const pass = Deno.env.get('OFFICE_PASS');
  if (!pass || req.headers.get('x-office-pass') !== pass) {
    return json({ error: 'Password salah' }, 401);
  }

  let b: any;
  try {
    b = await req.json();
  } catch (_) {
    return json({ error: 'JSON tidak valid' }, 400);
  }

  if (b && b.action === 'check') {
    const [g, q] = await Promise.all([checkGemini(), checkGroq()]);
    return json({ checks: { gemini: g, groq: q } });
  }

  const { agent, division, task, context } = b || {};
  if (!agent || !task) return json({ error: 'agent dan task wajib diisi' }, 400);

  const divStr = String(division || '-');
  const sys = SYSTEM(String(agent), divStr);
  const ctxRaw = JSON.stringify(context || {});
  const ctxSafe = ctxRaw.length > 6000 ? `${ctxRaw.slice(0, 6000)}...(truncated)` : ctxRaw;
  const user = `Konteks kantor (JSON):\n${ctxSafe}\n\nTugas dari Founder:\n${String(task).slice(0, 2000)}`;

  const order: [string, (s: string, u: string) => Promise<{ text: string; model: string }>][] =
    GEMINI_DIV.includes(divStr)
      ? [['gemini', gemini], ['groq', groq]]
      : [['groq', groq], ['gemini', gemini]];

  const errs: string[] = [];
  for (const [name, fn] of order) {
    try {
      const r = await fn(sys, user);
      if (r.text) return json({ reply: r.text, provider: name, model: r.model });
    } catch (e) {
      errs.push((e as Error).message);
    }
  }
  return json({ error: 'Semua penyedia gagal: ' + errs.join(' | ') }, 502);
});
