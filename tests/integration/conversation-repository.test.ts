import { describe, expect, it } from 'vitest';
import { mongoConversationRepository } from '../../src/infrastructure';

describe('Integration: MongoConversationRepository & Memory Persistence', () => {
  const userId = `usr_test_${Date.now()}`;
  const otherUserId = `usr_other_${Date.now()}`;

  it('should create a new conversation for a user', async () => {
    const conv = await mongoConversationRepository.createConversation({
      userId,
      title: 'Project Roadmap Q1',
      llmProvider: 'openai:gpt-4o-mini',
      vectorStore: 'qdrant',
    });

    expect(conv).toBeDefined();
    expect(conv.conversationId).toMatch(/^conv_/);
    expect(conv.userId).toBe(userId);
    expect(conv.title).toBe('Project Roadmap Q1');
    expect(conv.llmProvider).toBe('openai:gpt-4o-mini');
  });

  it('should list conversations isolated by userId', async () => {
    // Create another for this user
    await mongoConversationRepository.createConversation({
      userId,
      title: 'Second Conversation',
    });

    // Create one for different user
    await mongoConversationRepository.createConversation({
      userId: otherUserId,
      title: 'Secret Other User Conv',
    });

    const userConvs = await mongoConversationRepository.listConversations(userId);
    expect(userConvs.length).toBeGreaterThanOrEqual(2);
    expect(userConvs.every((c) => c.userId === userId)).toBe(true);

    const otherConvs = await mongoConversationRepository.listConversations(otherUserId);
    expect(otherConvs.every((c) => c.userId === otherUserId)).toBe(true);
  });

  it('should record and retrieve multi-turn messages within a conversation', async () => {
    const conv = await mongoConversationRepository.createConversation({
      userId,
      title: 'Multi-turn Memory Test',
    });

    const userMsg = await mongoConversationRepository.addMessage({
      conversationId: conv.conversationId,
      userId,
      role: 'user',
      content: 'What is our enterprise security policy?',
    });

    expect(userMsg.messageId).toMatch(/^msg_/);
    expect(userMsg.role).toBe('user');
    expect(userMsg.content).toBe('What is our enterprise security policy?');

    const assistantMsg = await mongoConversationRepository.addMessage({
      conversationId: conv.conversationId,
      userId,
      role: 'assistant',
      content: 'Our enterprise security policy mandates multi-tenant segregation and encryption.',
      citations: [
        {
          documentId: 'doc_123',
          filename: 'security.pdf',
          chunkIndex: 0,
          score: 0.95,
          snippet: 'All databases must enforce encryption...',
        },
      ],
    });

    expect(assistantMsg.role).toBe('assistant');
    expect(assistantMsg.citations).toHaveLength(1);

    const messages = await mongoConversationRepository.getMessages(conv.conversationId, userId);
    expect(messages).toHaveLength(2);
    expect(messages[0].role).toBe('user');
    expect(messages[1].role).toBe('assistant');
  });

  it('should delete conversation and cascaded messages', async () => {
    const conv = await mongoConversationRepository.createConversation({
      userId,
      title: 'To Be Deleted',
    });

    await mongoConversationRepository.addMessage({
      conversationId: conv.conversationId,
      userId,
      role: 'user',
      content: 'Ephemeral message',
    });

    const deleted = await mongoConversationRepository.deleteConversation(conv.conversationId, userId);
    expect(deleted).toBe(true);

    const checkConv = await mongoConversationRepository.getConversation(conv.conversationId, userId);
    expect(checkConv).toBeNull();

    const checkMsgs = await mongoConversationRepository.getMessages(conv.conversationId, userId);
    expect(checkMsgs).toHaveLength(0);
  });
});
