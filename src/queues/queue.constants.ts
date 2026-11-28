export const QUEUES = {
  INGESTION: 'document-ingestion',
  CHAT: 'chat-inference',
} as const;

export const JOBS = {
  INGEST_DOCUMENT: 'ingest-document-job',
  PROCESS_CHAT: 'process-chat-job',
} as const;

export function getChatStreamChannel(sessionId: string): string {
  return `chat:stream:${sessionId}`;
}
