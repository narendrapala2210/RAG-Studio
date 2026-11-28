import { Request, Response } from 'express';
import { mongoConversationRepository } from '../infrastructure';

export async function createConversation(req: Request, res: Response) {
  try {
    const userId = req.userContext?.userId || 'default_user';
    const { title, llmProvider, vectorStore } = req.body;

    const conversation = await mongoConversationRepository.createConversation({
      userId,
      title,
      llmProvider,
      vectorStore,
    });

    return res.status(201).json({
      success: true,
      conversation,
    });
  } catch (err: any) {
    console.error('Error creating conversation:', err);
    return res.status(500).json({ error: err.message || 'Failed to create conversation' });
  }
}

export async function listConversations(req: Request, res: Response) {
  try {
    const userId = req.userContext?.userId || 'default_user';
    const limit = req.query.limit ? parseInt(req.query.limit as string, 10) : 50;

    const conversations = await mongoConversationRepository.listConversations(userId, limit);

    return res.status(200).json({
      success: true,
      conversations,
    });
  } catch (err: any) {
    console.error('Error listing conversations:', err);
    return res.status(500).json({ error: err.message || 'Failed to list conversations' });
  }
}

export async function getConversation(req: Request, res: Response) {
  try {
    const userId = req.userContext?.userId || 'default_user';
    const conversationId = String(req.params.conversationId);

    const conversation = await mongoConversationRepository.getConversation(conversationId, userId);
    if (!conversation) {
      return res.status(404).json({ error: 'Conversation not found' });
    }

    const messages = await mongoConversationRepository.getMessages(conversationId, userId);

    return res.status(200).json({
      success: true,
      conversation,
      messages,
    });
  } catch (err: any) {
    console.error('Error getting conversation:', err);
    return res.status(500).json({ error: err.message || 'Failed to get conversation' });
  }
}

export async function deleteConversation(req: Request, res: Response) {
  try {
    const userId = req.userContext?.userId || 'default_user';
    const conversationId = String(req.params.conversationId);

    const deleted = await mongoConversationRepository.deleteConversation(conversationId, userId);
    if (!deleted) {
      return res.status(404).json({ error: 'Conversation not found or unauthorized' });
    }

    return res.status(200).json({
      success: true,
      message: 'Conversation and messages deleted successfully',
    });
  } catch (err: any) {
    console.error('Error deleting conversation:', err);
    return res.status(500).json({ error: err.message || 'Failed to delete conversation' });
  }
}

export async function getConversationMessages(req: Request, res: Response) {
  try {
    const userId = req.userContext?.userId || 'default_user';
    const conversationId = String(req.params.conversationId);

    const conversation = await mongoConversationRepository.getConversation(conversationId, userId);
    if (!conversation) {
      return res.status(404).json({ error: 'Conversation not found' });
    }

    const messages = await mongoConversationRepository.getMessages(conversationId, userId);

    return res.status(200).json({
      success: true,
      conversationId,
      messages,
    });
  } catch (err: any) {
    console.error('Error getting conversation messages:', err);
    return res.status(500).json({ error: err.message || 'Failed to get messages' });
  }
}
