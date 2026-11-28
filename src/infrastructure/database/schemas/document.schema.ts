import { Document, Schema, model } from 'mongoose';

export interface IDocumentRecord extends Document {
  documentId: string;
  userId: string;
  filename: string;
  fileSize: number;
  mimeType: string;
  storageKey: string;
  charCount: number;
  chunksCount: number;
  status: 'pending' | 'processing' | 'indexed' | 'failed';
  errorMessage?: string;
  embeddingProvider: string;
  vectorStore: string;
  processingTimeMs?: number;
  createdAt: Date;
  updatedAt: Date;
}

const documentSchema = new Schema<IDocumentRecord>(
  {
    documentId: { type: String, required: true, unique: true, index: true },
    userId: { type: String, required: true, index: true },
    filename: { type: String, required: true },
    fileSize: { type: Number, required: true, default: 0 },
    mimeType: { type: String, required: true, default: 'application/octet-stream' },
    storageKey: { type: String, required: true },
    charCount: { type: Number, default: 0 },
    chunksCount: { type: Number, default: 0 },
    status: {
      type: String,
      enum: ['pending', 'processing', 'indexed', 'failed'],
      default: 'pending',
      index: true,
    },
    errorMessage: { type: String },
    embeddingProvider: { type: String, default: 'ollama' },
    vectorStore: { type: String, default: 'qdrant' },
    processingTimeMs: { type: Number },
  },
  {
    timestamps: true,
    collection: 'documents',
  }
);

documentSchema.index({ userId: 1, createdAt: -1 });

export const DocumentModel = model<IDocumentRecord>('Document', documentSchema);
