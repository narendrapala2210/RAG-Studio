import { Document, Schema, model } from 'mongoose';
import { Citation } from '../../../types';

export interface IMessageRecord extends Document {
  messageId: string;
  conversationId: string;
  userId: string;
  role: 'user' | 'assistant' | 'system';
  content: string;
  citations?: Citation[];
  createdAt: Date;
}

const citationSubSchema = new Schema<Citation>(
  {
    documentId: { type: String, required: true },
    userId: { type: String },
    filename: { type: String, required: true },
    chunkIndex: { type: Number, required: true },
    snippet: { type: String, required: true },
    score: { type: Number, required: true },
  },
  { _id: false }
);

const messageSchema = new Schema<IMessageRecord>(
  {
    messageId: { type: String, required: true, unique: true, index: true },
    conversationId: { type: String, required: true, index: true },
    userId: { type: String, required: true, index: true },
    role: { type: String, enum: ['user', 'assistant', 'system'], required: true },
    content: { type: String, required: true },
    citations: { type: [citationSubSchema], default: [] },
  },
  {
    timestamps: { createdAt: true, updatedAt: false },
    collection: 'messages',
  }
);

messageSchema.index({ conversationId: 1, createdAt: 1 });
messageSchema.index({ userId: 1, conversationId: 1 });

export const MessageModel = model<IMessageRecord>('Message', messageSchema);
