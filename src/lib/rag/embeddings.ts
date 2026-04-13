/**
 * Gemini gemini-embedding-001 — 768 dimensions, free tier: 1,500 req/day
 * taskType distinguishes storage embeddings from query embeddings for better recall.
 */

const EMBED_URL =
  'https://generativelanguage.googleapis.com/v1beta/models/gemini-embedding-001:embedContent';

async function embed(text: string, taskType: 'RETRIEVAL_DOCUMENT' | 'RETRIEVAL_QUERY'): Promise<number[]> {
  const key = process.env.GEMINI_API_KEY;
  if (!key) throw new Error('GEMINI_API_KEY is not set');

  const resp = await fetch(`${EMBED_URL}?key=${key}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      model: 'models/gemini-embedding-001',
      content: { parts: [{ text }] },
      taskType,
    }),
  });

  if (!resp.ok) {
    const err = await resp.json().catch(() => ({})) as { error?: { message?: string } };
    throw new Error(`Gemini embedding error ${resp.status}: ${err?.error?.message ?? 'unknown'}`);
  }

  const data = await resp.json() as { embedding: { values: number[] } };
  return data.embedding.values;
}

/** Embed a document chunk for storage in the vector DB */
export function embedDocument(text: string): Promise<number[]> {
  return embed(text, 'RETRIEVAL_DOCUMENT');
}

/** Embed a user query for similarity search */
export function embedQuery(text: string): Promise<number[]> {
  return embed(text, 'RETRIEVAL_QUERY');
}
