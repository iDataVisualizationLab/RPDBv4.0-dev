/**
 * PDF fetching and text extraction pipeline:
 *   Azure proxy → binary → pdf-parse (local, free) → plain text → chunks
 *
 * Uses pdf-parse for local extraction — no Gemini quota needed.
 */

import * as pdfParseModule from 'pdf-parse';
// pdf-parse v1 exports a default function: pdfParse(buffer) => Promise<{ text }>
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const pdfParse: (buf: Buffer) => Promise<{ text: string }> =
  (pdfParseModule as any).default ?? pdfParseModule;

// ── Fetch ───────────────────────────────────────────────────────────────────

/**
 * Fetch a PDF from the Azure proxy and return its raw binary buffer.
 */
export async function fetchPdfBuffer(url: string, authToken?: string): Promise<Buffer> {
  const headers: Record<string, string> = {};
  if (authToken) headers['Authorization'] = `Bearer ${authToken}`;

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 60_000); // 60s for large PDFs

  let resp: Response;
  try {
    resp = await fetch(url, { headers, signal: controller.signal });
  } catch (err: unknown) {
    if (err instanceof Error && err.name === 'AbortError') {
      throw new Error(`PDF fetch timed out after 60s: ${url}`);
    }
    throw err;
  } finally {
    clearTimeout(timeout);
  }

  if (!resp.ok) throw new Error(`PDF fetch failed HTTP ${resp.status}. URL: ${url}`);

  const arrayBuffer = await resp.arrayBuffer();
  return Buffer.from(arrayBuffer);
}

/** @deprecated Use fetchPdfBuffer instead */
export async function fetchPdfAsBase64(url: string, authToken?: string): Promise<string> {
  const buf = await fetchPdfBuffer(url, authToken);
  return buf.toString('base64');
}

// ── Extract ─────────────────────────────────────────────────────────────────

/**
 * Extract all text from a PDF buffer using pdf-parse (local, free, no API).
 */
export async function extractTextFromPdfBuffer(buffer: Buffer, pdfName: string): Promise<string> {
  try {
    const data = await pdfParse(buffer);
    return data.text;
  } catch (err) {
    throw new Error(`pdf-parse failed for "${pdfName}": ${err instanceof Error ? err.message : String(err)}`);
  }
}

/** @deprecated kept for backwards compat — base64 is decoded back to buffer */
export async function extractTextFromPdf(base64Pdf: string, pdfName: string): Promise<string> {
  const buffer = Buffer.from(base64Pdf, 'base64');
  return extractTextFromPdfBuffer(buffer, pdfName);
}

// ── Chunk ────────────────────────────────────────────────────────────────────

const TARGET_WORDS = 400;

/**
 * Split extracted text into overlapping chunks of ~400 words.
 * Splits on paragraph boundaries to preserve semantic coherence.
 */
export function chunkText(text: string): string[] {
  const paragraphs = text
    .split(/\n{2,}/)
    .map((p) => p.trim())
    .filter((p) => p.length > 30);

  const chunks: string[] = [];
  let current: string[] = [];
  let wordCount = 0;

  for (const para of paragraphs) {
    const words = para.split(/\s+/).length;

    if (wordCount + words > TARGET_WORDS && current.length > 0) {
      chunks.push(current.join('\n\n'));
      // Keep the last paragraph for overlap / context continuity
      const overlap = current.slice(-1);
      current = [...overlap];
      wordCount = overlap.join(' ').split(/\s+/).length;
    }

    current.push(para);
    wordCount += words;
  }

  if (current.length > 0) chunks.push(current.join('\n\n'));
  return chunks;
}
