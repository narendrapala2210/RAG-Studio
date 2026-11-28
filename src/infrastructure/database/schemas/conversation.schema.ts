import { Document, Schema, model } from 'mongoose';

export interface IConversationRecord extends Document {
  conversationId: string;
  userId: string;
  title: string;
  llmProvider: string;
  vectorStore: string;
  createdAt: Date;
  updatedAt: Date;
}

const conversationSchema = new Schema<IConversationRecord>(
  {
    conversationId: { type: String, required: true, unique: true, index: true },
    userId: { type: String, required: true, index: true },
    title: { type: String, required: true, default: 'New Conversation' },
    llmProvider: { type: String, default: 'gemini' },
    vectorStore: { type: String, default: 'qdrant' },
  },
  {
    timestamps: true,
    collection: 'conversations',
  }
);

conversationSchema.index({ userId: 1, updatedAt: -1 });

export const ConversationModel = model<IConversationRecord>('Conversation', conversationSchema);
