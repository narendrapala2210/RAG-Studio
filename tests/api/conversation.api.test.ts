import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { app } from '../../src/app';
import { createTestToken } from '../helpers/auth.helper';

describe('API Contract: Conversation Endpoints', () => {
  const testUserId = `usr_api_${Date.now()}`;
  const authToken = createTestToken(testUserId, 'convo_tester');

  let createdConversationId: string;

  it('should create a new conversation on POST /api/conversations', async () => {
    const res = await request(app)
      .post('/api/conversations')
      .set('Authorization', `Bearer ${authToken}`)
      .send({
        title: 'API Test Conversation',
        llmProvider: 'openai:gpt-4o',
        vectorStore: 'qdrant',
      });

    expect(res.status).toBe(201);
    expect(res.body.success).toBe(true);
    expect(res.body.conversation).toBeDefined();
    expect(res.body.conversation.conversationId).toMatch(/^conv_/);
    expect(res.body.conversation.title).toBe('API Test Conversation');

    createdConversationId = res.body.conversation.conversationId;
  });

  it('should list conversations for authenticated user on GET /api/conversations', async () => {
    const res = await request(app)
      .get('/api/conversations')
      .set('Authorization', `Bearer ${authToken}`);

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(Array.isArray(res.body.conversations)).toBe(true);
    expect(res.body.conversations.length).toBeGreaterThanOrEqual(1);
  });

  it('should retrieve conversation detail and message history on GET /api/conversations/:id', async () => {
    const res = await request(app)
      .get(`/api/conversations/${createdConversationId}`)
      .set('Authorization', `Bearer ${authToken}`);

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.conversation.conversationId).toBe(createdConversationId);
    expect(Array.isArray(res.body.messages)).toBe(true);
  });

  it('should return 404 for non-existent conversation on GET /api/conversations/:id', async () => {
    const res = await request(app)
      .get('/api/conversations/conv_nonexistent_999')
      .set('Authorization', `Bearer ${authToken}`);

    expect(res.status).toBe(404);
  });

  it('should delete conversation on DELETE /api/conversations/:id', async () => {
    const res = await request(app)
      .delete(`/api/conversations/${createdConversationId}`)
      .set('Authorization', `Bearer ${authToken}`);

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);

    // Verify subsequent lookup yields 404
    const verifyRes = await request(app)
      .get(`/api/conversations/${createdConversationId}`)
      .set('Authorization', `Bearer ${authToken}`);

    expect(verifyRes.status).toBe(404);
  });
});
