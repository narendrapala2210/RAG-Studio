import express from 'express';
import fs from 'node:fs';
import multer from 'multer';
import path from 'node:path';
import {
  deleteDocument,
  listDocuments,
  uploadDocument,
} from '../controllers/document.controller.js';
import { getJobStatus } from '../controllers/job.controller.js';
import {
  getSystemStatus,
  searchChunks,
  streamChat,
} from '../controllers/query.controller.js';

const router = express.Router();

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

const upload = multer({
  storage,
  limits: { fileSize: 25 * 1024 * 1024 }, // 25 MB limit
});

// Document endpoints
router.post('/documents/upload', upload.single('file'), uploadDocument);
router.get('/documents', listDocuments);
router.delete('/documents/:documentId', deleteDocument);

// Job tracking endpoint
router.get('/jobs/:jobId', getJobStatus);

// Query endpoints
router.post('/query/search', searchChunks);
router.post('/query/chat', streamChat);

// Health & System Status
router.get('/status', getSystemStatus);

export default router;
