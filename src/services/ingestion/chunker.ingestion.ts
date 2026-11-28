import { DocumentChunk } from '../../types';

export interface ChunkOptions {
  chunkSize?: number;
  chunkOverlap?: number;
  separators?: string[];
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
    userId,
    filename,
    chunkIndex: idx + 1,
    totalChunks,
    text: content,
  }));
}

export interface HierarchicalChunkOptions {
  parentChunkSize?: number; // e.g. 1000
  childChunkSize?: number;  // e.g. 250
  childOverlap?: number;    // e.g. 50
  userId?: string;
}

/**
 * Splits document into small-to-big parent-child chunk hierarchies
 */
export function hierarchicalChunkText(
  text: string,
  documentId: string,
  filename: string,
  options: HierarchicalChunkOptions = {}
): DocumentChunk[] {
  const parentSize = options.parentChunkSize || 1000;
  const childSize = options.childChunkSize || 250;
  const childOverlap = options.childOverlap || 50;
  const userId = options.userId || 'default_user';

  // 1. Generate Parent Chunks (broader context paragraphs)
  const parentChunks = chunkText(text, documentId, filename, {
    chunkSize: parentSize,
    chunkOverlap: 100,
    userId,
  });

  const allChildChunks: DocumentChunk[] = [];
  let globalChildIndex = 0;

  // 2. For each parent chunk, generate focused child chunks
  for (let pIdx = 0; pIdx < parentChunks.length; pIdx++) {
    const parent = parentChunks[pIdx];
    const parentId = `${documentId}_parent_${pIdx}`;

    const children = chunkText(parent.text, documentId, filename, {
      chunkSize: childSize,
      chunkOverlap: childOverlap,
      userId,
    });

    for (let cIdx = 0; cIdx < children.length; cIdx++) {
      const child = children[cIdx];
      allChildChunks.push({
        id: `${documentId}_child_${globalChildIndex}`,
        documentId,
        userId,
        filename,
        chunkIndex: globalChildIndex + 1,
        totalChunks: 0,
        text: child.text,
        parentId,
        parentText: parent.text,
        metadata: {
          parentIndex: pIdx,
          childIndex: cIdx,
          isHierarchical: true,
        },
      });
      globalChildIndex++;
    }
  }

  const total = allChildChunks.length;
  for (const c of allChildChunks) {
    c.totalChunks = total;
  }

  return allChildChunks;
}
