import crypto from 'node:crypto';
import mongoose from 'mongoose';
import { ConversationModel, MessageModel } from '../schemas';
import { Citation } from '../../../types';

export interface CreateConversationInput {
  userId: string;
  title?: string;
  llmProvider?: string;
  vectorStore?: string;
}

export interface AddMessageInput {
  conversationId: string;
  userId: string;
  role: 'user' | 'assistant' | 'system';
  content: string;
  citations?: Citation[];
}

export class MongoConversationRepository {
  private inMemoryConversations = new Map<string, any>();
  private inMemoryMessages = new Map<string, any[]>();

  private isConnected(): boolean {
    return mongoose.connection.readyState === 1;
  }

  async createConversation(input: CreateConversationInput): Promise<any> {
    const conversationId = `conv_${crypto.randomUUID().slice(0, 10)}`;
    const record = {
      conversationId,
      userId: input.userId,
      title: input.title || 'New Conversation',
      llmProvider: input.llmProvider || 'gemini',
      vectorStore: input.vectorStore || 'qdrant',
      createdAt: new Date(),
      updatedAt: new Date(),
    };

    if (!this.isConnected()) {
      this.inMemoryConversations.set(conversationId, record);
      this.inMemoryMessages.set(conversationId, []);
      return record;
    }

    const doc = await ConversationModel.create(record);
    return doc.toObject ? doc.toObject() : doc;
  }

  async getConversation(conversationId: string, userId?: string): Promise<any | null> {
    if (!this.isConnected()) {
      const conv = this.inMemoryConversations.get(conversationId);
      if (!conv) return null;
      if (userId && conv.userId !== userId) return null;
      return conv;
    }

    const filter: any = { conversationId };
    if (userId) filter.userId = userId;
    return ConversationModel.findOne(filter).lean();
  }

  async listConversations(userId: string, limit = 50): Promise<any[]> {
    if (!this.isConnected()) {
      const results: any[] = [];
      for (const conv of this.inMemoryConversations.values()) {
        if (conv.userId === userId) {
          results.push(conv);
        }
      }
      return results
        .sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime())
        .slice(0, limit);
    }

    return ConversationModel.find({ userId })
      .sort({ updatedAt: -1 })
      .limit(limit)
      .lean();
  }

  async updateConversationTitle(conversationId: string, userId: string, title: string): Promise<boolean> {
    if (!this.isConnected()) {
      const conv = this.inMemoryConversations.get(conversationId);
      if (!conv || conv.userId !== userId) return false;
      conv.title = title;
      conv.updatedAt = new Date();
      return true;
    }

    const res = await ConversationModel.updateOne(
      { conversationId, userId },
      { $set: { title, updatedAt: new Date() } }
    );
    return res.modifiedCount > 0;
  }

  async deleteConversation(conversationId: string, userId: string): Promise<boolean> {
    if (!this.isConnected()) {
      const conv = this.inMemoryConversations.get(conversationId);
      if (!conv || conv.userId !== userId) return false;
      this.inMemoryConversations.delete(conversationId);
      this.inMemoryMessages.delete(conversationId);
      return true;
    }

    const res = await ConversationModel.deleteOne({ conversationId, userId });
    if (res.deletedCount > 0) {
      await MessageModel.deleteMany({ conversationId, userId });
      return true;
    }
    return false;
  }

  async addMessage(input: AddMessageInput): Promise<any> {
    const messageId = `msg_${crypto.randomUUID().slice(0, 10)}`;
    const record = {
      messageId,
      conversationId: input.conversationId,
      userId: input.userId,
      role: input.role,
      content: input.content,
      citations: input.citations || [],
      createdAt: new Date(),
    };

    if (!this.isConnected()) {
      const msgs = this.inMemoryMessages.get(input.conversationId) || [];
      msgs.push(record);
      this.inMemoryMessages.set(input.conversationId, msgs);

      // Update parent conversation timestamp
      const conv = this.inMemoryConversations.get(input.conversationId);
      if (conv) {
        conv.updatedAt = new Date();
      }
      return record;
    }

    const [doc] = await Promise.all([
      MessageModel.create(record),
      ConversationModel.updateOne(
        { conversationId: input.conversationId },
        { $set: { updatedAt: new Date() } }
      ),
    ]);

    return doc.toObject ? doc.toObject() : doc;
  }

  async getMessages(conversationId: string, userId?: string, limit = 100): Promise<any[]> {
    if (!this.isConnected()) {
      const msgs = this.inMemoryMessages.get(conversationId) || [];
      if (userId) {
        return msgs.filter((m) => m.userId === userId).slice(0, limit);
      }
      return msgs.slice(0, limit);
    }

    const filter: any = { conversationId };
    if (userId) filter.userId = userId;
    return MessageModel.find(filter)
      .sort({ createdAt: 1 })
      .limit(limit)
      .lean();
  }
}

export const mongoConversationRepository = new MongoConversationRepository();
