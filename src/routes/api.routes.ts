import express from 'express';
import fs from 'node:fs';
import multer from 'multer';
import path from 'node:path';
import {
  deleteDocument,
  getJobStatus,
  getSystemStatus,
  listDocuments,
  searchChunks,
  streamChat,
  uploadDocument,
  createConversation,
  listConversations,
  getConversation,
  deleteConversation,
  getConversationMessages,
  runBenchmarkHandler,
  evaluateQueryHandler,
} from '../controllers';
import { authContextMiddleware, createRateLimiter } from '../middleware';
import authRouter from './auth.routes';

const router = express.Router();

// Mount Auth Sub-router (public /register, /login, /logout)
router.use('/auth', authRouter);

// Apply User Auth Context to all RAG API routes below
router.use(authContextMiddleware);

// Ensure uploads folder exists
const uploadDir = path.resolve('./uploads');
if (!fs.existsSync(uploadDir)) {
  fs.mkdirSync(uploadDir, { recursive: true });
}

// Multer setup
const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, uploadDir),
  filename: (req, file, cb) => {
    const uniqueSuffix = `${Date.now()}-${Math.round(Math.random() * 1e9)}`;
    cb(null, `${uniqueSuffix}-${file.originalname}`);
  },
});

const ALLOWED_EXTENSIONS = new Set(['.pdf', '.txt', '.md', '.markdown', '.json', '.csv']);

const upload = multer({
  storage,
  limits: { fileSize: 25 * 1024 * 1024 }, // 25 MB limit
  fileFilter: (req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    if (!ALLOWED_EXTENSIONS.has(ext)) {
      return cb(
        new Error(`File extension '${ext}' is not permitted. Allowed: .pdf, .txt, .md, .json, .csv`)
      );
    }
    cb(null, true);
  },
});

// Rate limiters
const uploadLimiter = createRateLimiter({
  windowMs: 60 * 1000,
  maxRequests: 20,
  message: 'Upload limit reached (20 uploads/min). Please try again shortly.',
});

const queryLimiter = createRateLimiter({
  windowMs: 60 * 1000,
  maxRequests: 60,
  message: 'Query rate limit reached (60 requests/min). Please try again shortly.',
});

// Document endpoints
router.post('/documents/upload', uploadLimiter, upload.single('file'), uploadDocument);
router.get('/documents', listDocuments);
router.delete('/documents/:documentId', deleteDocument);

// Job tracking endpoint
router.get('/jobs/:jobId', getJobStatus);

// Query endpoints
router.post('/query/search', queryLimiter, searchChunks);
router.post('/query/chat', queryLimiter, streamChat);

// Conversation endpoints
router.post('/conversations', createConversation);
router.get('/conversations', listConversations);
router.get('/conversations/:conversationId', getConversation);
router.delete('/conversations/:conversationId', deleteConversation);
router.get('/conversations/:conversationId/messages', getConversationMessages);

// RAG Evaluation & Benchmarking endpoints
router.post('/eval/benchmark', queryLimiter, runBenchmarkHandler);
router.post('/eval/query', queryLimiter, evaluateQueryHandler);

// Health & System Status
router.get('/status', getSystemStatus);

export default router;
