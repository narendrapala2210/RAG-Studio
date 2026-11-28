# ⚡ Multi-Provider Enterprise RAG Platform

A modular, production-ready Retrieval-Augmented Generation (RAG) system built with **Node.js, Express 5, and TypeScript** following **Clean Architecture** principles.

Features multi-tenant user authentication, enterprise security hardening (Helmet CSP/HSTS, CORS whitelist, Multer extension filters, Bull-Board protection), persistent metadata storage with **MongoDB (Mongoose)**, enterprise vector search with **Qdrant**, hybrid retrieval (**Dense Vector + Sparse BM25 + Reciprocal Rank Fusion**), two-stage precision reranking (**Cross-Encoder + Cohere API**), hierarchical parent-child chunking (**Small-to-Big Retrieval**), automated RAG quality evaluation suite (**RAG Triad Metrics**), interactive Web UI conversation drawer, background job queues with **BullMQ & Redis 7**, query caching, full-stack Docker multi-stage containerization, GitHub Actions CI/CD pipeline, and real-time Server-Sent Events (SSE) streaming answers with citation tracking.

**Author:** Narendra  
**License:** Enterprise / MIT  
**Version:** 1.0.0 (Production Grade)  

---

## 🌟 Key Features

- **Production Clean Architecture**:
  - **Core Layer (`src/core/`)**: Structured logging (Pino) and domain-specific `AppError` taxonomy.
  - **Domain Layer (`src/domain/`)**: Pure domain models (`SafeUser`, `Citation`, `DocumentChunk`, `SearchResult`) and repository contracts (`IUserRepository`, `IDocumentRepository`, `IConversationRepository`).
  - **Application Layer (`src/application/`)**: Isolated, testable use cases for authentication (`RegisterUseCase`, `LoginUseCase`), document ingestion (`IngestDocumentUseCase`), and retrieval (`SearchChunksUseCase`).
  - **Infrastructure Layer (`src/infrastructure/`)**: MongoDB Mongoose schemas & repositories (`UserModel`, `DocumentModel`, `ConversationModel`, `MessageModel`), Qdrant client, Local vector store, Redis cache, and BullMQ queue producers.
  - **Presentation Layer (`src/controllers/`, `src/routes/`)**: Express controllers, middlewares (JWT auth, rate limiting), and routing.

- **Enterprise Security Hardening**:
  - **Helmet Protection**: Strict Content Security Policy (CSP) headers, HTTP Strict Transport Security (HSTS), and clickjacking prevention.
  - **CORS Whitelist**: Configurable origin restriction via `CORS_ALLOWED_ORIGINS` environment variable.
  - **Multer File Validation**: Strict file extension whitelist (`.pdf`, `.txt`, `.md`, `.markdown`, `.json`, `.csv`) rejecting arbitrary or executable file uploads at the middleware layer.
  - **Bull-Board Security**: Admin queue dashboard at `/admin/queues` guarded by JWT bearer authentication.

- **Authentication, Authorization & Data Isolation**:
  - **Multi-Tenant User Segregation**: Strict `userId` scoping across MongoDB document records, conversation sessions, Qdrant vector payload filters, BM25 indices, and query cache keys.
  - **Cryptographic Security**: High-entropy scrypt password hashing (16-byte random salt, 64-byte key length) and HMAC-SHA256 JWT bearer token issuance.
  - **Rate Limiting Protection**: Sliding window rate limiting (`express-rate-limit`) protecting auth, document ingestion, and chat inference endpoints.

- **Interactive Web UI & Session Drawer**:
  - Segmented sidebar tabs toggling between Knowledge Base upload/library and **Saved Chat Sessions**.
  - **`+ New Chat`** button to initiate fresh dialogues with active session indicator badge.
  - Instant historical message loading with verified source citation accordions.
  - One-click conversation cascade deletion with instant reactive UI refresh.

- **Persistent Multi-Turn Chat Sessions**:
  - **Conversation Management**: Full REST CRUD endpoints (`/api/conversations`) for managing named chat sessions.
  - **Message History & Memory**: Messages stored in MongoDB with roles (`user`, `assistant`), content, timestamps, and exact citation source cards.
  - **Conversational Memory Injection**: Recent turns automatically incorporated into RAG inference queries for contextual follow-up questions.

- **Hierarchical Parent-Child Chunking (Small-to-Big Retrieval)**:
  - Splits documents into focused child chunks for high-precision dense vector matching and keyword indexing.
  - Links child chunks to broader parent context blocks (`parentId`, `parentText`).
  - Automatically deduplicates and injects the complete parent context into LLM prompts to eliminate fragmented contexts.

- **Two-Stage Advanced RAG Retrieval & Reranking**:
  - **Stage 1: High-Recall Hybrid Retrieval**: Combines **Dense Semantic Embeddings** (Qdrant) with **Sparse Lexical BM25** search using Reciprocal Rank Fusion (RRF, $k=60$) to build a 16-candidate pool.
  - **Stage 2: Precision Cross-Encoder Reranking**: Re-scores candidate chunks using cross-attention token interaction, exact phrase matching bonus, contiguous bigram co-occurrence, and positional early-mention density, with seamless fallback to Cohere Rerank API.

- **Automated RAG Quality & Evaluation Suite (`/api/eval`)**:
  - Evaluates retrieval and generation against the classic **RAG Triad**:
    - **Context Recall**: Percentage of ground truth reference context covered by retrieved citations.
    - **Context Precision**: Rank-discounted signal-to-noise ratio of retrieved chunks.
    - **Answer Faithfulness**: Sentence-level claim verification against source context to eliminate hallucinations.
    - **Answer Relevance**: Semantic alignment and intent coverage between query and response.
  - Endpoints: `POST /api/eval/benchmark` and `POST /api/eval/query`.

- **Multi-Provider LLM & Embedding Switching**:
  - **OpenAI**: Support for `gpt-4o-mini` (default), `gpt-4o`, and `o1-mini` with 768-dim reduced embeddings (`text-embedding-3-small`, `text-embedding-3-large`) for unified Qdrant schema compatibility.
  - **Google Gemini SDK**: `gemini-1.5-flash` and `text-embedding-004`.
  - **Ollama (100% Local & Free)**: Offline inference via `llama3.2` and `nomic-embed-text` with deterministic offline resilience fallback.
  - Dynamic runtime switching per request without backend restarts.

- **Asynchronous Job Queues & Worker Scaling**:
  - **BullMQ + Redis 7**: Offloads CPU-intensive PDF parsing, chunking, and embedding generation to background workers to prevent HTTP timeout issues.
  - **Redis Pub/Sub Token Streaming**: Decoupled worker processes stream inference deltas directly to client SSE connections.
  - **Bull-Board Dashboard**: Interactive monitoring UI at `/admin/queues` showing job lifecycle (active, completed, delayed, failed).
  - **Synchronous Fallback**: Gracefully falls back to direct synchronous ingestion if Redis is not started.

- **Full-Stack Containerization (Docker & Compose)**:
  - Multi-stage `Dockerfile` with Alpine builder and secure non-root `nodejs` production runner.
  - Orchestrated `docker-compose.yml` including `mongodb`, `qdrant`, `redis`, `api`, and `worker` services.

- **CI/CD Pipeline (GitHub Actions)**:
  - Matrix testing across Node 20 & 22 executing the entire 4-tier testing pyramid and Docker image build verification on every commit.

- **4-Tier Testing Pyramid (Vitest & Supertest)**:
  - 100% passing test pyramid: Unit, Integration, API Contract, Evaluation, and End-to-End lifecycle tests (23 test suites, 80 automated tests).

---

## 🏗️ Architecture & Project Structure

```
├── .github/workflows/ci.yml              # GitHub Actions CI/CD matrix pipeline
├── public/                               # Built-in Interactive Web UI
│   ├── index.html                        # Single-page interface with Sessions Drawer
│   ├── styles.css                        # Modern dark-mode styling
│   └── app.js                            # SSE event consumer, Auth & Session switcher
├── src/
│   ├── core/                             # Cross-cutting concerns
│   │   ├── errors/                       # AppError, ValidationError, AuthError, NotFoundError
│   │   └── logging/                      # Pino production-grade structured logger
│   ├── domain/                           # Pure business entities & contracts
│   │   ├── models/                       # User, Citation, DocumentChunk, SearchResult
│   │   └── repositories/                 # IUserRepository, IDocumentRepository, IConversationRepository
│   ├── application/                      # Application Use Cases
│   │   ├── auth/                         # RegisterUseCase, LoginUseCase
│   │   ├── documents/                    # IngestDocumentUseCase
│   │   └── query/                        # SearchChunksUseCase
│   ├── infrastructure/                   # External adapters & storage
│   │   ├── database/                     # MongoDB connection, Mongoose schemas & repositories
│   │   │   ├── schemas/                  # user, document, conversation, message schemas
│   │   │   └── repositories/             # mongo-user, mongo-document, mongo-conversation repos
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
│   │   ├── conversation.controller.ts    # Create, list, get, delete conversations
│   │   ├── eval.controller.ts            # Benchmark report and ad-hoc query evaluation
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
│   │   ├── evaluation/                   # RAG Triad evaluation & benchmark reporting
│   │   ├── ingestion/                    # Parser, recursive chunker & hierarchical chunker
│   │   ├── providers/                    # Gemini, Ollama, & OpenAI adapters
│   │   └── search/                       # BM25 sparse index, RRF fusion, & Reranker
│   ├── app.ts                            # Express application setup
│   └── server.ts                         # Server entrypoint & graceful shutdown
├── Dockerfile                            # Multi-stage production Dockerfile
├── .dockerignore                         # Optimized container build exclusions
├── docker-compose.yml                    # Multi-container orchestration
└── package.json                          # Scripts & dependencies
```

---

## 🚀 Quickstart & Docker Operations

### 1. Installation
```bash
git clone <repo-url>
cd RAG
npm install
cp .env.example .env
```

### 2. Environment Configuration
Edit `.env` with your API keys:
```ini
PORT=3000
NODE_ENV=development

# LLM & Vector Store Selection
DEFAULT_LLM_PROVIDER=gemini        # 'gemini' | 'ollama' | 'openai'
DEFAULT_VECTOR_STORE=qdrant        # 'qdrant' | 'local'

# OpenAI Configuration
OPENAI_API_KEY=your_openai_api_key_here
OPENAI_CHAT_MODEL=gpt-4o-mini      # 'gpt-4o-mini' | 'gpt-4o' | 'o1-mini'
OPENAI_EMBED_MODEL=text-embedding-3-small

# Google Gemini Configuration
GEMINI_API_KEY=your_gemini_api_key_here

# Infrastructure Connections
MONGODB_URI=mongodb://127.0.0.1:27017/rag_db
REDIS_HOST=127.0.0.1
REDIS_PORT=6379
QDRANT_URL=http://127.0.0.1:6333
```

### 3. Docker Deployment Commands
```bash
# Launch background services (MongoDB, Qdrant, Redis)
npm run services:up

# Build full-stack application containers
npm run docker:build

# Launch entire production stack in Docker
npm run docker:up

# Stop all Docker services
npm run docker:down
```

### 4. Development Workflow
```bash
# Start API server in watch mode
npm run dev

# Start BullMQ worker in watch mode
npm run worker
```

Open `http://localhost:3000` to access the interactive web interface, or `http://localhost:3000/admin/queues` for Bull-Board.

---

## 🧪 Comprehensive 4-Tier Testing Suite

The testing pyramid spans 23 test suites with 80 automated tests executing across all layers:

```bash
# Run complete test suite (23 suites, 80 tests)
npm test

# Run RAG Triad evaluation benchmark
npm run test:eval

# Run specific test tiers
npm run test:unit          # Unit: Crypto, BM25, RRF, Chunker, Hierarchical, Reranker, OpenAI, Eval
npm run test:integration   # Integration: MongoDB, Qdrant, User Store, Cache, Conversations
npm run test:api           # API Contracts: Auth, Documents, Rate Limiter, Health, Conversations, Eval
npm run test:e2e           # End-to-End: Full multi-user isolation lifecycle
```

---

## 🔒 Security & Compliance

- **Multi-Tenant Scoping**: All database queries and vector point searches enforce `userId` segregation.
- **Strict Headers**: Helmet CSP directives and HSTS enabled.
- **Upload Sanitization**: Multer whitelist rejects non-document extensions before writing to disk.
- **Admin Protection**: Admin queues UI protected by JWT authentication guards.

**Multi-Provider Enterprise RAG Platform**  
*Authored by Narendra | Enterprise RAG Studio 2026*
