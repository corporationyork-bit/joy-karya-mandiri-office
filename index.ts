// Deploy sebagai Supabase Edge Function: office-agent (atau nama yang Anda pakai)
// Secrets wajib: OFFICE_PASS, GEMINI_API_KEY, GROQ_API_KEY
// Opsional: GEMINI_MODEL, GROQ_MODEL, ALLOWED_ORIGIN (contoh: https://corporationyork-bit.github.io)

const baseCorsHeaders: Record<string, string> = {
  'Access-Control-Allow-Headers': 'content-type, x-office-pass',
  'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
};

function corsHeaders(req: Request): Record<string, string> {
  const allowed = (Deno.env.get('ALLOWED_ORIGIN') || '*').trim();
  const origin = req.headers.get('origin') || '';
  const allowOrigin =
    allowed === '*'
      ? '*'
      : allowed
          .split(',')
          .map((s) => s.trim())
          .includes(origin)
        ? origin
        : '';

  return {
    ...baseCorsHeaders,
    ...(allowOrigin ? { 'Access-Control-Allow-Origin': allowOrigin } : {}),
    ...(allowed !== '*' ? { Vary: 'Origin' } : {}),
  };
}

function json(req: Request, data: unknown, status = 200): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      ...corsHeaders(req),
      'Content-Type': 'application/json; charset=utf-8',
    },
  });
}

const GEMINI_DIVISIONS = new Set([
  'direktur',
  'finance',
  'procurement',
  'product development',
]);

const SYSTEM_PROMPT = (agent: string, division: string) =>
  [
    `Kamu adalah "${agent}", agency AI divisi ${division} di perusahaan Joy Karya Mandiri.`,
    'Jawab dalam Bahasa Indonesia, ringkas, praktis, dan berbasis konteks yang diberikan.',
    'Jangan mengarang angka, status, atau fakta yang tidak ada di konteks.',
    'Setiap keputusan yang mengubah uang, harga, kontrak, atau stok wajib ditulis sebagai usulan untuk disetujui Founder.',
  ].join(' ');

async function fetchWithTimeout(
  url: string,
  init: RequestInit,
  timeoutMs = 25000,
): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, { ...init, signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
}

async function sha256Bytes(value: string): Promise<Uint8Array> {
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(value));
  return new Uint8Array(buf);
}

async function timingSafeEqualStr(a: string, b: string): Promise<boolean> {
  const [ha, hb] = await Promise.all([sha256Bytes(a), sha256Bytes(b)]);
  let diff = 0;
  for (let i = 0; i < ha.length; i++) diff |= ha[i] ^ hb[i];
  return diff === 0;
}

type ProviderName = 'gemini' | 'groq';
type ProviderResult = { text: string; model: string };
type ProviderFn = (sys: string, user: string) => Promise<ProviderResult>;

interface GeminiPart {
  text?: string;
}

interface GeminiResponse {
  candidates?: Array<{
    content?: {
      parts?: GeminiPart[];
    };
  }>;
}

interface GroqResponse {
  choices?: Array<{
    message?: {
      content?: string;
    };
  }>;
}

async function callGemini(sys: string, user: string): Promise<ProviderResult> {
  const model = (Deno.env.get('GEMINI_MODEL') || 'gemini-flash-latest').trim();
  const apiKey = (Deno.env.get('GEMINI_API_KEY') || '').trim();
  if (!apiKey) throw new Error('gemini missing key');

  const res = await fetchWithTimeout(
    `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`,
    {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-goog-api-key': apiKey,
      },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: sys }] },
        contents: [{ role: 'user', parts: [{ text: user }] }],
        generationConfig: {
          temperature: 0.3,
          maxOutputTokens: 1200,
        },
      }),
    },
  );

  if (!res.ok) {
    const errText = (await res.text()).slice(0, 200);
    throw new Error(`gemini ${res.status} ${errText}`);
  }

  const data = (await res.json()) as GeminiResponse;
  const text = (data.candidates?.[0]?.content?.parts || [])
    .map((p) => p.text || '')
    .join('')
    .trim();

  if (!text) throw new Error('gemini empty response');
  return { text, model };
}

async function callGroq(sys: string, user: string): Promise<ProviderResult> {
  const model = (Deno.env.get('GROQ_MODEL') || 'openai/gpt-oss-20b').trim();
  const apiKey = (Deno.env.get('GROQ_API_KEY') || '').trim();
  if (!apiKey) throw new Error('groq missing key');

  const res = await fetchWithTimeout('https://api.groq.com/openai/v1/chat/completions', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      model,
      temperature: 0.3,
      max_tokens: 1200,
      messages: [
        { role: 'system', content: sys },
        { role: 'user', content: user },
      ],
    }),
  });

  if (!res.ok) {
    const errText = (await res.text()).slice(0, 200);
    throw new Error(`groq ${res.status} ${errText}`);
  }

  const data = (await res.json()) as GroqResponse;
  const text = (data.choices?.[0]?.message?.content || '').trim();
  if (!text) throw new Error('groq empty response');
  return { text, model };
}

async function classifyKeyCheck(res: Response) {
  if (res.ok) return { status: 'valid', detail: 'Key aktif' };
  const raw = await res.text();
  let detail = raw.slice(0, 160);
  try {
    const parsed = JSON.parse(raw);
    detail = parsed?.error?.message || detail;
  } catch {
    // ignore
  }

  if (res.status === 429) return { status: 'limit', detail: 'Kuota atau limit tercapai' };
  if (/expired/i.test(detail)) return { status: 'expired', detail };
  if ([400, 401, 403].includes(res.status)) return { status: 'invalid', detail };
  return { status: 'error', detail: `HTTP ${res.status} ${detail}` };
}

async function checkGemini() {
  const key = (Deno.env.get('GEMINI_API_KEY') || '').trim();
  if (!key) return { status: 'missing', detail: 'Secret GEMINI_API_KEY belum diisi' };
  try {
    const res = await fetchWithTimeout(
      'https://generativelanguage.googleapis.com/v1beta/models?pageSize=1',
      { headers: { 'x-goog-api-key': key } },
      10000,
    );
    return await classifyKeyCheck(res);
  } catch (err) {
    return { status: 'error', detail: (err as Error).message };
  }
}

async function checkGroq() {
  const key = (Deno.env.get('GROQ_API_KEY') || '').trim();
  if (!key) return { status: 'missing', detail: 'Secret GROQ_API_KEY belum diisi' };
  try {
    const res = await fetchWithTimeout(
      'https://api.groq.com/openai/v1/models',
      { headers: { Authorization: `Bearer ${key}` } },
      10000,
    );
    return await classifyKeyCheck(res);
  } catch (err) {
    return { status: 'error', detail: (err as Error).message };
  }
}

function safeContextString(context: unknown, maxLen = 6000): string {
  if (context === undefined || context === null) return '{}';
  try {
    const raw = typeof context === 'string' ? context : JSON.stringify(context);
    return raw.length > maxLen ? `${raw.slice(0, maxLen)}...(truncated)` : raw;
  } catch {
    return '{"error":"context_unserializable"}';
  }
}

function buildProviderOrder(
  division: string,
  preferred?: unknown,
): Array<[ProviderName, ProviderFn]> {
  const pref = typeof preferred === 'string' ? preferred.trim().toLowerCase() : 'auto';
  if (pref === 'gemini') return [['gemini', callGemini], ['groq', callGroq]];
  if (pref === 'groq') return [['groq', callGroq], ['gemini', callGemini]];

  const useGeminiFirst = GEMINI_DIVISIONS.has(division.trim().toLowerCase());
  return useGeminiFirst
    ? [['gemini', callGemini], ['groq', callGroq]]
    : [['groq', callGroq], ['gemini', callGemini]];
}

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders(req) });
  }

  if (req.method === 'GET') {
    return json(req, {
      ok: true,
      service: 'Joy Karya Mandiri Agency HQ',
      info: 'Fungsi agent aktif. Panggil dengan POST dan header x-office-pass.',
    });
  }

  if (req.method !== 'POST') {
    return json(req, { error: 'Gunakan POST' }, 405);
  }

  const expectedPass = (Deno.env.get('OFFICE_PASS') || '').trim();
  const providedPass = (req.headers.get('x-office-pass') || '').trim();
  if (!expectedPass || !providedPass || !(await timingSafeEqualStr(expectedPass, providedPass))) {
    return json(req, { error: 'Password salah' }, 401);
  }

  let body: Record<string, unknown>;
  try {
    const parsed = await req.json();
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      return json(req, { error: 'Payload JSON harus berupa object' }, 400);
    }
    body = parsed as Record<string, unknown>;
  } catch {
    return json(req, { error: 'JSON tidak valid' }, 400);
  }

  if (body.action === 'check') {
    const [geminiStatus, groqStatus] = await Promise.all([checkGemini(), checkGroq()]);
    return json(req, { checks: { gemini: geminiStatus, groq: groqStatus } });
  }

  const agent = typeof body.agent === 'string' ? body.agent.trim() : '';
  const task = typeof body.task === 'string' ? body.task.trim() : '';
  const division =
    typeof body.division === 'string' && body.division.trim() ? body.division.trim() : '-';

  if (!agent || !task) {
    return json(req, { error: 'agent dan task wajib diisi' }, 400);
  }

  const sys = SYSTEM_PROMPT(agent, division);
  const ctxSafe = safeContextString(body.context);
  const taskSafe = task.slice(0, 2000);
  const user = `Konteks kantor (JSON):\n\( {ctxSafe}\n\nTugas dari Founder:\n \){taskSafe}`;

  const order = buildProviderOrder(division, body.provider);
  const errors: string[] = [];

  for (const [provider, fn] of order) {
    try {
      const result = await fn(sys, user);
      return json(req, {
        reply: result.text,
        provider,
        model: result.model,
      });
    } catch (err) {
      errors.push(`${provider}: ${(err as Error).message}`);
    }
  }

  return json(
    req,
    {
      error: 'Semua penyedia gagal',
      details: errors,
    },
    502,
  );
});
