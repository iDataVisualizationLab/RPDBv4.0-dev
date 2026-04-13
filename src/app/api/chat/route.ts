/**
 * POST /api/chat  — RAG-powered Forensic AI
 *
 * Flow:
 *   1. Embed the user's latest message  (Gemini text-embedding-004, free)
 *   2. Retrieve top-5 relevant chunks   (Upstash Vector, free tier)
 *   3. Build a focused system prompt    (~2–3K tokens instead of full PDFs)
 *   4. Answer with Groq Llama 3.3 70B  (free tier, fast)
 *
 * Scales to hundreds of PDFs with no cost increase per query.
 */
import { NextRequest, NextResponse } from 'next/server';
import { embedQuery } from '@/lib/rag/embeddings';
import { querySimilar } from '@/lib/rag/vectorStore';

const GROQ_API_KEY = () => process.env.GROQ_API_KEY;
const GROQ_URL = 'https://api.groq.com/openai/v1/chat/completions';
const GROQ_MODEL = 'llama-3.3-70b-versatile';

// ── Rate limiting ─────────────────────────────────────────────────────────────
declare global {
  // eslint-disable-next-line no-var
  var _forensicChatRL: number[];
}

function checkRateLimit(): { allowed: boolean; retryAfterSec?: number } {
  if (!globalThis._forensicChatRL) globalThis._forensicChatRL = [];
  const now = Date.now();
  globalThis._forensicChatRL = globalThis._forensicChatRL.filter((t) => now - t < 60_000);
  if (globalThis._forensicChatRL.length >= 30) {
    const oldest = globalThis._forensicChatRL[0];
    return { allowed: false, retryAfterSec: Math.ceil((60_000 - (now - oldest)) / 1000) };
  }
  globalThis._forensicChatRL.push(now);
  return { allowed: true };
}

// ── Input sanitisation ────────────────────────────────────────────────────────
function sanitize(text: string, maxLen = 1000): string {
  return text
    .replace(/<[^>]*>/g, '')
    .replace(/javascript:/gi, '')
    .replace(/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/g, '')
    .trim()
    .slice(0, maxLen);
}

// ── Route handler ─────────────────────────────────────────────────────────────
export async function POST(req: NextRequest) {
  const groqKey = GROQ_API_KEY();
  if (!groqKey) {
    return NextResponse.json({ detail: 'GROQ_API_KEY is not set' }, { status: 500 });
  }

  let body: { messages?: { role: string; content: string }[]; sectionContext?: string | null };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ detail: 'Invalid JSON' }, { status: 400 });
  }

  const { messages, sectionContext } = body;
  if (!Array.isArray(messages) || messages.length === 0) {
    return NextResponse.json({ detail: 'messages array is required' }, { status: 400 });
  }

  const rl = checkRateLimit();
  if (!rl.allowed) {
    return NextResponse.json(
      { detail: `Rate limit exceeded. Retry in ${rl.retryAfterSec}s.` },
      { status: 429 },
    );
  }

  // ── Step 1: embed the user's latest message ────────────────────────────────
  const lastUserMsg = [...messages].reverse().find((m) => m.role === 'user');
  const queryText = sanitize(lastUserMsg?.content ?? '', 500);
  if (!queryText) return NextResponse.json({ detail: 'No user message found' }, { status: 400 });

  let retrievedChunks: string[] = [];
  let ragAvailable = true;

  try {
    const queryVector = await embedQuery(queryText);

    // Bias retrieval toward the currently selected section + global results
    const sectionId = (() => {
      if (!sectionContext) return null;
      try {
        const ctx = JSON.parse(sectionContext);
        return ctx.ID ?? ctx.sectionId ?? ctx['Test Section'] ?? null;
      } catch { return null; }
    })();

    const [globalChunks, sectionChunks] = await Promise.all([
      querySimilar(queryVector, 4),
      sectionId ? querySimilar(queryVector, 3, sectionId) : Promise.resolve([]),
    ]);

    // Deduplicate
    const seen = new Set<string>();
    retrievedChunks = [...sectionChunks, ...globalChunks]
      .filter((c) => {
        const key = `${c.sectionId}-${c.chunkIndex}`;
        if (seen.has(key)) return false;
        seen.add(key);
        return true;
      })
      .slice(0, 5)
      .map((c) => `[Source: ${c.pdfName}]\n${c.text}`);
  } catch (err) {
    console.warn('[chat] RAG unavailable, falling back to no-context mode:', err);
    ragAvailable = false;
  }

  // ── Step 2: build system prompt ────────────────────────────────────────────
  const contextBlock = retrievedChunks.length > 0
    ? `=== RELEVANT REPORT EXCERPTS (from PDF knowledge base) ===\n${retrievedChunks.join('\n\n---\n\n')}`
    : '=== NOTE: PDF knowledge base not yet ingested. Answer from general pavement engineering knowledge only. ===';

  const sectionBlock = sectionContext
    ? `\n=== CURRENTLY SELECTED SECTION ===\n${sanitize(sectionContext, 3000)}`
    : '';

  const systemPrompt = `You are RPDB Forensic AI — a specialist in Texas highway pavement forensic evaluations by Texas Tech University for TxDOT.

${contextBlock}
${sectionBlock}

=== INSTRUCTIONS ===
- Answer ONLY from the report excerpts above when relevant. Cite the source (e.g., "Per the BW8 IH45 evaluation...").
- Define terms when used: FWD = Falling Weight Deflectometer, DCP = Dynamic Cone Penetrometer, LTE = Load Transfer Efficiency, CRCP = Continuously Reinforced Concrete Pavement, RCC = Roller Compacted Concrete, MSE = Mechanically Stabilized Earth, ASB = Asphalt-Stabilized Base, CTB = Cement-Treated Base, LTS = Lime-Treated Subgrade.
- Be concise and technically precise. No generic filler.
- If the excerpts don't contain the answer, say so clearly.${ragAvailable ? '' : '\n- Run POST /api/chat/ingest to index all PDF reports for full knowledge base access.'}`;

  // ── Step 3: call Groq Llama 3.3 70B ───────────────────────────────────────
  const groqMessages = [
    { role: 'system', content: systemPrompt },
    ...messages
      .filter((m) => (m as any).id !== 'welcome')
      .map((m) => ({
        role: m.role === 'user' ? 'user' : 'assistant',
        content: sanitize(m.content, 1000),
      }))
      .filter((m) => m.content),
  ];

  try {
    const resp = await fetch(GROQ_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${groqKey}`,
      },
      body: JSON.stringify({
        model: GROQ_MODEL,
        messages: groqMessages,
        temperature: 0.4,
        max_tokens: 700,
      }),
    });

    if (!resp.ok) {
      const err = await resp.json().catch(() => ({})) as { error?: { message?: string } };
      const msg = err?.error?.message ?? `Groq HTTP ${resp.status}`;
      console.error('[chat] Groq error:', msg);
      if (resp.status === 429) {
        return NextResponse.json({ detail: 'AI rate limited. Please wait a moment.' }, { status: 429 });
      }
      return NextResponse.json({ detail: 'AI service error.' }, { status: 502 });
    }

    const data = await resp.json() as {
      choices?: { message?: { content?: string } }[];
    };
    const reply = data?.choices?.[0]?.message?.content ?? 'Unable to generate a response. Please try again.';
    return NextResponse.json({ reply });
  } catch (err) {
    console.error('[chat] Network error:', err);
    return NextResponse.json({ detail: 'Failed to reach Groq API.' }, { status: 500 });
  }
}