import fs from 'node:fs/promises';
import path from 'node:path';
import { PDFParse } from 'pdf-parse';

export interface ExtractedDocument {
  text: string;
  charCount: number;
  metadata: Record<string, any>;
}

export async function extractTextFromFile(
  filePath: string,
  originalFilename: string
): Promise<ExtractedDocument> {
  const ext = path.extname(originalFilename).toLowerCase();

  if (ext === '.pdf') {
    const buffer = await fs.readFile(filePath);
    const parser = new PDFParse({ data: buffer });
    try {
      const textResult = await parser.getText();
      const text = typeof textResult === 'string' ? textResult : (textResult as any).text || '';
      return {
        text: text.trim(),
        charCount: text.length,
        metadata: {
          originalFilename,
          type: 'pdf',
        },
      };
    } finally {
      await parser.destroy();
    }
  }

  // Text, Markdown, JSON, CSV
  const content = await fs.readFile(filePath, 'utf-8');
  return {
    text: content.trim(),
    charCount: content.length,
    metadata: {
      originalFilename,
      type: ext.replace('.', '') || 'text',
    },
  };
}
