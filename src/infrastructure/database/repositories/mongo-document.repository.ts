import mongoose from 'mongoose';
import { DocumentModel, IDocumentRecord } from '../schemas/document.schema';

export interface CreateDocumentInput {
  documentId: string;
  userId: string;
  filename: string;
  fileSize: number;
  mimeType: string;
  storageKey: string;
  charCount?: number;
  chunksCount?: number;
  status?: 'pending' | 'processing' | 'indexed' | 'failed';
  embeddingProvider?: string;
  vectorStore?: string;
  processingTimeMs?: number;
}

export class MongoDocumentRepository {
  private isConnected(): boolean {
    return mongoose.connection.readyState === 1;
  }

  async create(input: CreateDocumentInput): Promise<any> {
    if (!this.isConnected()) {
      return input;
    }

    return DocumentModel.create({
      ...input,
      status: input.status || 'pending',
      vectorStore: input.vectorStore || 'qdrant',
    });
  }

  async findById(documentId: string, userId?: string): Promise<any | null> {
    if (!this.isConnected()) return null;

    const query: any = { documentId };
    if (userId) query.userId = userId;

    return DocumentModel.findOne(query).lean();
  }

  async listByUser(userId: string): Promise<any[]> {
    if (!this.isConnected()) return [];

    return DocumentModel.find({ userId }).sort({ createdAt: -1 }).lean();
  }

  async updateStatus(
    documentId: string,
    status: 'pending' | 'processing' | 'indexed' | 'failed',
    extra?: { chunksCount?: number; charCount?: number; errorMessage?: string; processingTimeMs?: number }
  ): Promise<void> {
    if (!this.isConnected()) return;

    await DocumentModel.updateOne(
      { documentId },
      {
        $set: {
          status,
          ...(extra || {}),
        },
      }
    );
  }

  async delete(documentId: string, userId: string): Promise<boolean> {
    if (!this.isConnected()) return true;

    const res = await DocumentModel.deleteOne({ documentId, userId });
    return res.deletedCount > 0;
  }
}

export const mongoDocumentRepository = new MongoDocumentRepository();
