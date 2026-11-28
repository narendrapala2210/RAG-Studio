import { DocumentChunk } from '../../types/index.js';

export interface ChunkOptions {
  chunkSize?: number;
  chunkOverlap?: number;
  separators?: string[];
  tenantId?: string;
  userId?: string;
}

export function chunkText(
  text: string,
  documentId: string,
  filename: string,
  options: ChunkOptions = {}
): DocumentChunk[] {
  const chunkSize = options.chunkSize || 800;
  const chunkOverlap = options.chunkOverlap || 150;
  const separators = options.separators || ['\n\n', '\n', '. ', '? ', '! ', '; ', ' '];
  const tenantId = options.tenantId || 'default_tenant';
  const userId = options.userId || 'default_user';

  // Helper function to split recursively
  function splitText(input: string, sepIndex: number): string[] {
    if (input.length <= chunkSize || sepIndex >= separators.length) {
      return input.trim() ? [input.trim()] : [];
    }

    const sep = separators[sepIndex];
    const parts = input.split(sep);
    const chunks: string[] = [];
    let current = '';

    for (const part of parts) {
      const candidate = current ? current + sep + part : part;
      if (candidate.length <= chunkSize) {
        current = candidate;
      } else {
        if (current.trim()) {
          chunks.push(current.trim());
        }
        if (part.length > chunkSize) {
          // Sub-split recursively
          const subSplits = splitText(part, sepIndex + 1);
          chunks.push(...subSplits);
          current = '';
        } else {
          current = part;
        }
      }
    }

    if (current.trim()) {
      chunks.push(current.trim());
    }

    return chunks;
  }

  const rawChunks = splitText(text, 0);

  // Apply overlap if consecutive chunks exist
  const overlappedChunks: string[] = [];
  for (let i = 0; i < rawChunks.length; i++) {
    let chunk = rawChunks[i];
    if (i > 0 && chunkOverlap > 0) {
      const prevChunk = rawChunks[i - 1];
      const overlapText = prevChunk.slice(-chunkOverlap);
      chunk = `... ${overlapText} \n${chunk}`;
    }
    overlappedChunks.push(chunk);
  }

  const totalChunks = overlappedChunks.length;

  return overlappedChunks.map((content, idx) => ({
    id: `${documentId}_chunk_${idx}`,
    documentId,
    tenantId,
    userId,
    filename,
    chunkIndex: idx + 1,
    totalChunks,
    text: content,
  }));
}
