/**
 * POST /api/chat/ingest
 *
 * One-time (or on-demand) admin endpoint that:
 *   1. Fetches each forensic PDF from Azure blob storage
 *   2. Extracts full text via Gemini Flash (multimodal PDF understanding)
 *   3. Chunks the text into ~400-word segments
 *   4. Embeds each chunk with Gemini text-embedding-004
 *   5. Upserts all vectors into Upstash Vector
 *
 * Protected by INGEST_SECRET header — only admins should call this.
 *
 * Run once (or whenever PDFs are updated) — takes ~2–5 min for all sections.
 *
 * Example call:
 *   curl -X POST http://localhost:3000/api/chat/ingest \
 *     -H "x-ingest-secret: <INGEST_SECRET>" \
 *     -H "x-auth-token: <user-jwt-optional>"
 */
import { NextRequest, NextResponse } from 'next/server';
import { FORENSIC_PDFS, AZURE_PROXY } from '@/lib/rag/config';
import { fetchPdfBuffer, extractTextFromPdfBuffer, chunkText } from '@/lib/rag/pdfExtract';
import { embedDocument } from '@/lib/rag/embeddings';
import { upsertChunks, deleteSection, ChunkRecord } from '@/lib/rag/vectorStore';

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

export async function POST(req: NextRequest) {
  // ── Auth guard ──────────────────────────────────────────────────────────
  const secret = req.headers.get('x-ingest-secret');
  if (!process.env.INGEST_SECRET || secret !== process.env.INGEST_SECRET) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const authToken = req.headers.get('x-auth-token') ?? undefined;

  // Support ingesting a single section or all
  const body = await req.json().catch(() => ({})) as { sectionId?: string };
  const targets = body.sectionId
    ? FORENSIC_PDFS.filter((p) => p.sectionId === body.sectionId)
    : FORENSIC_PDFS;

  if (targets.length === 0) {
    return NextResponse.json({ error: 'No matching sections found' }, { status: 400 });
  }

  const results: {
    sectionId: string;
    pdfName: string;
    status: 'ok' | 'error';
    chunks?: number;
    error?: string;
  }[] = [];

  for (const pdf of targets) {
    try {
      const proxyUrl = AZURE_PROXY + encodeURIComponent(pdf.azurePath);

      console.log(`[ingest] ▶ Fetching ${pdf.pdfName}...`);
      const buffer = await fetchPdfBuffer(proxyUrl, authToken);

      console.log(`[ingest] ▶ Extracting text from ${pdf.pdfName}...`);
      const text = await extractTextFromPdfBuffer(buffer, pdf.pdfName);

      const chunks = chunkText(text);
      console.log(`[ingest] ▶ ${chunks.length} chunks — embedding ${pdf.sectionId}...`);

      // Remove old vectors for this section before re-ingesting
      await deleteSection(pdf.sectionId);

      // Embed + batch upsert
      const records: ChunkRecord[] = [];

      for (let i = 0; i < chunks.length; i++) {
        // Retry on 429 with exponential backoff
        let vector: number[] | null = null;
        for (let attempt = 0; attempt < 5; attempt++) {
          try {
            vector = await embedDocument(chunks[i]);
            break;
          } catch (embedErr: unknown) {
            const msg = embedErr instanceof Error ? embedErr.message : String(embedErr);
            if (msg.includes('429') && attempt < 4) {
              const waitMs = 60_000 * (attempt + 1); // 60s, 120s, 180s, 240s
              console.warn(`[ingest] 429 on chunk ${i}, retrying in ${waitMs / 1000}s...`);
              await sleep(waitMs);
            } else {
              throw embedErr;
            }
          }
        }
        if (!vector) throw new Error(`Failed to embed chunk ${i} after retries`);
        records.push({
          id: `${pdf.sectionId}__chunk__${i}`,
          sectionId: pdf.sectionId,
          pdfName: pdf.pdfName,
          chunkIndex: i,
          text: chunks[i],
          vector,
        });
        // Stay within Gemini free-tier RPM limit
        await sleep(500);
      }

      await upsertChunks(records);
      console.log(`[ingest] ✓ ${pdf.sectionId} done (${chunks.length} vectors)`);
      results.push({ sectionId: pdf.sectionId, pdfName: pdf.pdfName, status: 'ok', chunks: chunks.length });
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : String(err);
      console.error(`[ingest] ✗ ${pdf.sectionId}:`, message);
      results.push({ sectionId: pdf.sectionId, pdfName: pdf.pdfName, status: 'error', error: message });
    }
  }

  const ok = results.filter((r) => r.status === 'ok').length;
  const failed = results.filter((r) => r.status === 'error').length;
  return NextResponse.json({ summary: { ok, failed }, results });
}
