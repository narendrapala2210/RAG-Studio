import { createBullBoard } from '@bull-board/api';
import { BullMQAdapter } from '@bull-board/api/bullMQAdapter';
import { ExpressAdapter } from '@bull-board/express';
import { getChatQueue } from '../queues/chat.queue';
import { getIngestionQueue } from '../queues/ingestion.queue';

export function createBullBoardDashboard() {
  const serverAdapter = new ExpressAdapter();
  serverAdapter.setBasePath('/admin/queues');

  createBullBoard({
    queues: [
      new BullMQAdapter(getIngestionQueue()),
      new BullMQAdapter(getChatQueue()),
    ],
    serverAdapter,
  });

  return serverAdapter.getRouter();
}
