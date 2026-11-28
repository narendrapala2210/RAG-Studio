# ⚡ Multi-Provider Enterprise RAG Platform

A modular, production-ready Retrieval-Augmented Generation (RAG) system built with **Node.js, Express 5, and TypeScript** following **Clean Architecture** principles.

Features multi-tenant user authentication, persistent metadata storage with **MongoDB (Mongoose)**, enterprise vector search with **Qdrant**, hybrid retrieval (**Dense Vector + Sparse BM25 + Reciprocal Rank Fusion**), background job queues with **BullMQ & Redis 7**, query caching, and real-time Server-Sent Events (SSE) streaming answers with citation tracking.

---

## 🌟 Key Features

- **Production Clean Architecture**:
  - **Core Layer (`src/core/`)**: Structured logging (Pino) and domain-specific `AppError` taxonomy.
  - **Domain Layer (`src/domain/`)**: Pure domain models (`SafeUser`, `Citation`, `DocumentChunk`, `SearchResult`) and repository contracts (`IUserRepository`, `IDocumentRepository`).
  - **Application Layer (`src/application/`)**: Isolated, testable use cases for authentication (`RegisterUseCase`, `LoginUseCase`), document ingestion (`IngestDocumentUseCase`), and retrieval (`SearchChunksUseCase`).
  - **Infrastructure Layer (`src/infrastructure/`)**: MongoDB Mongoose schemas & repositories, Qdrant client, Local vector store, Redis cache, and BullMQ queue producers.
  - **Presentation Layer (`src/controllers/`, `src/routes/`)**: Express controllers, middlewares (JWT auth, rate limiting), and routing.

- **Authentication, Authorization & Data Isolation**:
  - **Multi-Tenant User Segregation**: Strict `userId` scoping across MongoDB document records, Qdrant vector payload filters, BM25 indices, and query cache keys.
  - **Cryptographic Security**: High-entropy scrypt password hashing (16-byte random salt, 64-byte key length) and HMAC-SHA256 JWT bearer token issuance.
  - **Rate Limiting Protection**: Sliding window rate limiting (`express-rate-limit`) protecting auth, document ingestion, and chat inference endpoints.

- **Persistent Database Layer (MongoDB via Mongoose)**:
  - **User Store**: Indexed on `userId` (unique), `username` (unique), and `email` (unique).
  - **Document Metadata**: Indexed on `documentId`, `userId`, and `status` (`pending` $\to$ `processing` $\to$ `indexed` $\to$ `failed`).
  - **Repository Resilience**: Automatic fallback to local persistence if MongoDB is temporarily offline in lightweight dev/test environments.

- **Enterprise Vector Search (Qdrant by Default)**:
  - **Primary Vector Engine**: Powered by **Qdrant** (`@qdrant/js-client-rest`) running on port `6333` with 768-dimensional cosine distance collections and UUID point mapping.
  - **Zero-Setup Fallback**: Embedded persistent local JSON vector store available on-demand.

- **Hybrid Search & Reciprocal Rank Fusion (RRF)**:
  - Combines **Dense Semantic Embeddings** with **Sparse Lexical BM25** search using Reciprocal Rank Fusion ($k=60$) for optimal recall and ranking precision.

- **Multi-Provider LLM & Embedding Switching**:
  - **OpenAI**: Support for `gpt-4o-mini` (default), `gpt-4o`, and `o1-mini` with 768-dim reduced embeddings (`text-embedding-3-small`, `text-embedding-3-large`).
  - **Google Gemini SDK**: `gemini-1.5-flash` and `text-embedding-004`.
  - **Ollama (100% Local & Free)**: Offline inference via `llama3.2` and `nomic-embed-text`.
  - Dynamic runtime switching per request without backend restarts.

- **Asynchronous Job Queues & Worker Scaling**:
  - **BullMQ + Redis 7**: Offloads CPU-intensive PDF parsing, chunking, and embedding generation to background workers to prevent HTTP timeout issues.
  - **Redis Pub/Sub Token Streaming**: Decoupled worker processes stream inference deltas directly to client SSE connections.
  - **Bull-Board Dashboard**: Interactive monitoring UI at `/admin/queues` showing job lifecycle (active, completed, delayed, failed).
  - **Synchronous Fallback**: Gracefully falls back to direct synchronous ingestion if Redis is not started.

- **Fast Query Caching (<50ms)**:
  - LRU / Redis query cache with automatic user-scoped invalidation on document uploads or deletions.

- **4-Tier Testing Pyramid (Vitest & Supertest)**:
  - 100% passing test pyramid: Unit, Integration, API Contract, and End-to-End lifecycle tests (55+ automated tests).

---

## 🏗️ Architecture & Project Structure

```
├── public/                               # Built-in Interactive Web UI
│   ├── index.html                        # Single-page interface
│   ├── styles.css                        # Modern dark-mode styling
│   └── app.js                            # SSE event consumer & DOM handlers
├── src/
│   ├── core/                             # Cross-cutting concerns
│   │   ├── errors/                       # AppError, ValidationError, AuthError, NotFoundError
│   │   └── logging/                      # Pino production-grade structured logger
│   ├── domain/                           # Pure business entities & contracts
│   │   ├── models/                       # User, Citation, DocumentChunk, SearchResult
│   │   └── repositories/                 # IUserRepository, IDocumentRepository interfaces
│   ├── application/                      # Application Use Cases
│   │   ├── auth/                         # RegisterUseCase, LoginUseCase
│   │   ├── documents/                    # IngestDocumentUseCase
│   │   └── query/                        # SearchChunksUseCase
│   ├── infrastructure/                   # External adapters & storage
│   │   ├── database/                     # MongoDB connection, Mongoose schemas & repositories
│   │   │   ├── schemas/                  # user.schema.ts, document.schema.ts
│   │   │   └── repositories/             # mongo-user.repository.ts, mongo-document.repository.ts
│   │   └── repositories/                 # json-user.repository.ts (resilience fallback)
│   ├── config/                           # Environment configuration
│   │   ├── app.config.ts                 # Zod-validated nested config
│   │   └── redis.config.ts               # Redis connection options & health probe
│   ├── middleware/                       # HTTP Express middlewares
│   │   ├── auth.middleware.ts            # JWT authentication & UserContext injector
│   │   └── rate-limiter.middleware.ts    # Sliding-window rate limiters
│   ├── controllers/                      # HTTP request controllers
│   │   ├── auth.controller.ts            # Register, login, me
│   │   ├── document.controller.ts        # Upload, list, delete documents
│   │   ├── job.controller.ts             # BullMQ background job polling
│   │   └── query.controller.ts           # Hybrid search & SSE streaming chat
│   ├── routes/                           # Route definitions & mounting
│   │   ├── api.routes.ts                 # Main /api router
│   │   └── auth.routes.ts                # /api/auth router
│   ├── queues/                           # BullMQ Queue producers & pub/sub channels
│   ├── workers/                          # BullMQ Worker consumers (Ingestion & Chat)
│   ├── dashboard/                        # Bull-Board visual dashboard mounting
│   ├── services/                         # Technical domain services
│   │   ├── auth/                         # Crypto & token services
│   │   ├── cache/                        # Query caching & invalidation
│   │   ├── ingestion/                    # Document parser (PDF/TXT/MD) & recursive chunker
│   │   ├── providers/                    # Gemini & Ollama adapters
│   │   ├── search/                       # BM25 sparse index & RRF fusion
│   │   └── vectorstore/                  # Qdrant (default) & Local vector stores
│   ├── app.ts                            # Express application factory & middleware setup
│   └── server.ts                         # Server bootstrap & graceful shutdown lifecycle
├── tests/                                # 4-Tier Testing Pyramid
│   ├── unit/                             # AppError, BM25, Chunker, Crypto, RRF, UseCases
│   ├── integration/                      # Mongo repositories, Local vectorstore, Cache, Storage
│   ├── api/                              # Supertest API contracts: Auth, Document, Health, RateLimiter
│   ├── e2e/                              # End-to-end multi-user RAG lifecycle & data isolation
│   ├── fixtures/                         # Test fixtures & sample documents
│   └── helpers/                          # Auth token & cleanup test utilities
├── docker-compose.yml                    # MongoDB (27017), Qdrant (6333), Redis (6379)
├── sample-data/                          # Ready-to-use sample documents
├── .env.example
├── tsconfig.json
└── package.json
```

---

## 🚀 Quick Start Guide

### 1. Prerequisites
- [Node.js](https://nodejs.org/) v20+
- [Docker & Docker Compose](https://www.docker.com/) (for MongoDB, Qdrant, and Redis)
- [Ollama](https://ollama.com/) (for 100% offline local LLM inference)

---

### 2. Launch Infrastructure Services

Start **MongoDB**, **Qdrant**, and **Redis** with a single command:
```bash
npm run services:up
```

*Or start individual services as needed:*
- **MongoDB**: `npm run mongo:up` *(Port 27017)*
- **Qdrant**: `npm run qdrant:up` *(Port 6333, Web Dashboard: [http://localhost:6333/dashboard](http://localhost:6333/dashboard))*
- **Redis**: `npm run redis:up` *(Port 6379)*

To stop all services:
```bash
npm run services:down
```

---

### 3. Environment Configuration

Copy the sample environment file:
```bash
cp .env.example .env
```

Key environment settings in `.env`:
```env
# Server
PORT=3000
NODE_ENV=development

# Authentication & Security
JWT_SECRET=super-secret-jwt-key-replace-in-production-min32chars
JWT_EXPIRES_IN=24h

# Database (MongoDB Mongoose)
MONGODB_URI=mongodb://127.0.0.1:27017/rag_db

# Primary Vector Store (Qdrant by default)
DEFAULT_VECTOR_STORE=qdrant
QDRANT_URL=http://127.0.0.1:6333
QDRANT_COLLECTION=rag_documents

# Redis & Background Queues
REDIS_HOST=127.0.0.1
REDIS_PORT=6379

# LLM Providers
DEFAULT_LLM_PROVIDER=ollama
OLLAMA_BASE_URL=http://127.0.0.1:11434
OLLAMA_CHAT_MODEL=llama3.2
OLLAMA_EMBED_MODEL=nomic-embed-text

# Optional: Google Gemini
GEMINI_API_KEY=your_gemini_api_key_here

# Optional: OpenAI (gpt-4o-mini, gpt-4o, o1-mini)
OPENAI_API_KEY=your_openai_api_key_here
OPENAI_CHAT_MODEL=gpt-4o-mini
OPENAI_EMBED_MODEL=text-embedding-3-small
```

---

### 4. Setup Ollama Models (Default Local LLM)

If running locally with Ollama, pull the default models:
```bash
ollama pull llama3.2
ollama pull nomic-embed-text
```

---

### 5. Run the Application

#### Development Mode (with Live Hot-Reloading)
```bash
npm run dev
```

#### Production Build & Execution
```bash
# Typecheck & bundle with esbuild
npm run build

# Start production server
npm start
```

Open your browser at:
- **Interactive Web UI**: [http://localhost:3000](http://localhost:3000)
- **BullMQ Queue Dashboard**: [http://localhost:3000/admin/queues](http://localhost:3000/admin/queues)
- **Health Check Endpoint**: [http://localhost:3000/health](http://localhost:3000/health)

---

## 🧪 Testing Pyramid (Vitest & Supertest)

The project includes an enterprise-grade 4-tier testing pyramid:

```bash
# Run all 60+ tests across the pyramid
npm test

# Run specific testing tiers
npm run test:unit          # Fast unit tests: pure functions, use cases, crypto, RRF, chunker
npm run test:integration   # Integration tests: MongoDB repositories, cache, storage, vectorstore
npm run test:api           # API contract tests: auth, documents, health probe, rate limiter
npm run test:e2e           # End-to-end multi-user RAG lifecycle & data isolation test

# Run tests in watch mode
npm run test:watch
```

---

## 📡 API Reference

### 🔐 Authentication (`/api/auth`)
- `POST /api/auth/register`
  - Body: `{ "username": "alice", "email": "alice@example.com", "password": "SecurePassword123!", "displayName": "Alice" }`
  - Returns: Safe user record and signed JWT token.
- `POST /api/auth/login`
  - Body: `{ "username": "alice", "password": "SecurePassword123!" }`
  - Returns: Safe user record and signed JWT token.
- `GET /api/auth/me`
  - Header: `Authorization: Bearer <token>`
  - Returns: Current user profile and roles.

---

### 📄 Document Management (`/api/documents`)
- `POST /api/documents/upload`
  - Headers: `Authorization: Bearer <token>` (or `x-user-id`)
  - Body: `multipart/form-data` with `file`, optional `llmProvider`, `vectorStore` (defaults to `qdrant`).
  - Asynchronously enqueues job via BullMQ; records metadata in MongoDB.
  - Returns HTTP 202 (`queued: true`, `jobId`, `statusUrl`).
- `GET /api/documents`
  - Headers: `Authorization: Bearer <token>`
  - Lists indexed documents belonging to the authenticated user from MongoDB.
- `DELETE /api/documents/:documentId`
  - Headers: `Authorization: Bearer <token>`
  - Removes document metadata from MongoDB, vectors from Qdrant, and entries from BM25.

---

### ⏳ Ingestion Job Progress (`/api/jobs`)
- `GET /api/jobs/:id`
  - Returns job progress stage (`extracting`, `chunking`, `embedding`, `indexing`, `completed`) and percent completion.

---

### 🔍 Search & Streaming Chat (`/api/query`)
- `POST /api/query/search`
  - Headers: `Authorization: Bearer <token>`
  - Body: `{ "query": "What are the server specs?", "topK": 4, "vectorStore": "qdrant" }`
  - Returns hybrid search results (dense vector + BM25 with RRF scoring).
- `POST /api/query/chat` (Server-Sent Events)
  - Headers: `Authorization: Bearer <token>`
  - Body: `{ "question": "Summarize the vacation policy", "llmProvider": "ollama", "vectorStore": "qdrant" }`
  - SSE Event Stream:
    - `event: init` — Metadata and latency info.
    - `event: citations` — Verified source document chunks with confidence percentages.
    - `event: delta` — Token-by-token typewriter text generation.
    - `event: done` — Completion signal with final stats.

---

### 🩺 System Diagnostics & Monitoring
- `GET /health`
  - Liveness & readiness probe reporting status of MongoDB, Redis, and default vector store.
- `GET /api/status`
  - Detailed health diagnostics for Gemini, Ollama, and Qdrant.
- `GET /admin/queues`
  - Bull-Board visual interface for monitoring active, waiting, and failed background queue jobs.

---

## 💡 Walkthrough (Presentation Script)

1. **Start Services & App**:
   ```bash
   npm run services:up
   npm run dev
   ```
2. **Access Web Studio**:
   - Open [http://localhost:3000](http://localhost:3000).
   - Check the top header showing **Active Vector DB: Qdrant** and **LLM: Ollama (or Gemini)**.
3. **Upload Knowledge**:
   - Drag and drop `sample-data/rag_handbook.md` into the dropzone.
   - Watch the BullMQ background ingestion worker chunk and embed the document in real time.
4. **Inspect Background Queue**:
   - Open [http://localhost:3000/admin/queues](http://localhost:3000/admin/queues) to inspect the Bull-Board dashboard showing completed jobs.
5. **Ask Questions with Streaming & Citations**:
   - Query: *"Summarize the vacation policy"* or *"What GPU clusters do we run?"*.
   - Watch the real-time token-by-token SSE streaming response.
   - Expand the **"Sources & Citations"** drawer to verify source chunks and match percentages.
6. **Multi-User Data Isolation**:
   - Register two distinct users (`user1` and `user2`).
   - Documents uploaded by `user1` are strictly invisible to `user2` across MongoDB records, Qdrant vectors, BM25 indices, and query cache.
