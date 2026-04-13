/**
 * Local file-based vector store — no external database required.
 *
 * Embeddings are written to  data/embeddings.json  (auto-created on first ingest).
 * An in-memory cache avoids re-reading the file on every chat request.
 *
 * Scale: comfortably handles ~50,000 chunks (~500 PDFs) in RAM.
 * No Upstash account needed — delete UPSTASH_* vars from .env.local.
 */
import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'fs';
import { join } from 'path';

export interface ChunkRecord {
  id: string;
  sectionId: string;
  pdfName: string;
  chunkIndex: number;
  text: string;
  vector: number[];
}

export interface SimilarChunk {
  sectionId: string;
  pdfName: string;
  chunkIndex: number;
  text: string;
  score: number;
}

const DATA_DIR = join(process.cwd(), 'data');
const STORE_PATH = join(DATA_DIR, 'embeddings.json');

// Module-level cache — survives across requests in the same Node.js process
let _cache: Map<string, ChunkRecord> | null = null;

function getCache(): Map<string, ChunkRecord> {
  if (_cache) return _cache;
  if (!existsSync(STORE_PATH)) {
    _cache = new Map();
    return _cache;
  }
  try {
    const records = JSON.parse(readFileSync(STORE_PATH, 'utf-8')) as ChunkRecord[];
    _cache = new Map(records.map((r) => [r.id, r]));
  } catch {
    _cache = new Map();
  }
  return _cache;
}

function persist(map: Map<string, ChunkRecord>): void {
  if (!existsSync(DATA_DIR)) mkdirSync(DATA_DIR, { recursive: true });
  writeFileSync(STORE_PATH, JSON.stringify(Array.from(map.values())), 'utf-8');
  _cache = map;
}

function cosine(a: number[], b: number[]): number {
  let dot = 0, na = 0, nb = 0;
  for (let i = 0; i < a.length; i++) {
    dot += a[i] * b[i];
    na += a[i] * a[i];
    nb += b[i] * b[i];
  }
  return dot / (Math.sqrt(na) * Math.sqrt(nb) || 1);
}

export async function upsertChunks(chunks: ChunkRecord[]): Promise<void> {
  const store = getCache();
  for (const c of chunks) store.set(c.id, c);
  persist(store);
}

export async function querySimilar(
  queryVector: number[],
  topK = 5,
  filterSectionId?: string,
): Promise<SimilarChunk[]> {
  const store = getCache();
  const candidates = filterSectionId
    ? Array.from(store.values()).filter((r) => r.sectionId === filterSectionId)
    : Array.from(store.values());
  return candidates
    .map((r) => ({
      sectionId: r.sectionId,
      pdfName: r.pdfName,
      chunkIndex: r.chunkIndex,
      text: r.text,
      score: cosine(queryVector, r.vector),
    }))
    .sort((a, b) => b.score - a.score)
    .slice(0, topK);
}

export async function deleteSection(sectionId: string): Promise<void> {
  const store = getCache();
  for (const [id, r] of store) {
    if (r.sectionId === sectionId) store.delete(id);
  }
  persist(store);
}