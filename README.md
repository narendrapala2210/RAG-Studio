# ⚡ Multi-Provider Enterprise RAG Platform

<p align="center">
  <img src="https://img.shields.io/badge/Node.js-20.x%20%7C%2022.x-339933?style=for-the-badge&logo=nodedotjs&logoColor=white" alt="Node.js" />
  <img src="https://img.shields.io/badge/TypeScript-5.x-3178C6?style=for-the-badge&logo=typescript&logoColor=white" alt="TypeScript" />
  <img src="https://img.shields.io/badge/Express-5.x-000000?style=for-the-badge&logo=express&logoColor=white" alt="Express" />
  <img src="https://img.shields.io/badge/Qdrant-Vector%20DB-DC2626?style=for-the-badge&logo=qdrant&logoColor=white" alt="Qdrant" />
  <img src="https://img.shields.io/badge/MongoDB-7.0-47A248?style=for-the-badge&logo=mongodb&logoColor=white" alt="MongoDB" />
  <img src="https://img.shields.io/badge/Redis-7%20%2B%20BullMQ-DC382D?style=for-the-badge&logo=redis&logoColor=white" alt="Redis" />
  <img src="https://img.shields.io/badge/Vitest-80%20Tests%20Passing-6E9F18?style=for-the-badge&logo=vitest&logoColor=white" alt="Vitest" />
  <img src="https://img.shields.io/badge/Docker-Multi--Stage-2496ED?style=for-the-badge&logo=docker&logoColor=white" alt="Docker" />
  <img src="https://img.shields.io/badge/License-MIT-blue?style=for-the-badge" alt="License" />
</p>

A production-grade, modular Retrieval-Augmented Generation (RAG) platform built with **Node.js, Express 5, and TypeScript** adopting **Clean Architecture** patterns.

The platform provides multi-tenant user authentication, enterprise security hardening (Helmet CSP/HSTS, CORS whitelist, Multer extension filters, Bull-Board protection), persistent metadata storage with **MongoDB (Mongoose)**, enterprise vector search with **Qdrant**, hybrid retrieval (**Dense Vector + Sparse BM25 + Reciprocal Rank Fusion**), two-stage precision reranking (**Cross-Encoder + Cohere API**), hierarchical parent-child chunking (**Small-to-Big Retrieval**), automated RAG quality evaluation suite (**RAG Triad Metrics**), interactive Web UI with saved conversation sessions drawer, asynchronous job queues with **BullMQ & Redis 7**, query caching, full-stack Docker multi-stage containerization, GitHub Actions CI/CD pipeline, and real-time Server-Sent Events (SSE) streaming answers with citation tracking.

**Author:** Narendra  
**System:** Multi-Provider Enterprise RAG Studio  
**Version:** 1.0.0 (Production Grade)  
**License:** Enterprise / MIT  

---

## 📑 Table of Contents
1. [System Architecture](#-system-architecture)
2. [Key Enterprise Features](#-key-enterprise-features)
3. [Two-Stage Retrieval & Small-to-Big Pipeline](#-two-stage-retrieval--small-to-big-pipeline)
4. [Project Structure](#-project-structure)
5. [Interactive Web UI](#-interactive-web-ui)
6. [API Endpoints Reference](#-api-endpoints-reference)
7. [Environment Configuration](#-environment-configuration)
8. [Quickstart & Operations](#-quickstart--operations)
9. [Docker Deployment](#-docker-deployment)
10. [4-Tier Testing Pyramid](#-4-tier-testing-pyramid)
11. [Security & Compliance](#-security--compliance)

---

## 🏛️ System Architecture

```
                                  +------------------------------------+
                                  |     Interactive Web Client         |
                                  | (Single Page App / SSE Consumer)   |
                                  +-----------------+------------------+
                                                    | HTTP / SSE
                                                    v
+---------------------------------------------------------------------------------------------------+
| Express 5 API Server (Clean Architecture)                                                         |
|                                                                                                   |
|  [Security Gateways]                                                                              |
|  ├── Helmet Protection (CSP, HSTS, X-Frame-Options, No-Sniff)                                      |
|  ├── Environment-driven CORS Whitelist                                                            |
|  ├── Strict Multer File Extension Whitelist (.pdf, .txt, .md, .json, .csv)                        |
|  └── Sliding-Window Rate Limiters (Auth, Upload, Chat, Evaluation)                                |
|                                                                                                   |
|  [Presentation Layer]                                                                             |
|  ├── AuthController          ├── DocumentController      ├── ConversationController              |
|  ├── QueryController         ├── JobController           └── EvalController                      |
|                                                                                                   |
|  [Application Layer (Use Cases)]                                                                  |
|  ├── RegisterUseCase         ├── LoginUseCase            ├── IngestDocumentUseCase               |
|  ├── SearchChunksUseCase     └── EvaluateRAGUseCase                                              |
|                                                                                                   |
|  [Domain Services & Pipeline]                                                                     |
|  ├── Hierarchical Chunker    ├── BM25 Sparse Index       ├── Reciprocal Rank Fusion (RRF)         |
|  ├── Cross-Encoder Reranker  ├── Query Cache (Redis)     └── RAG Triad Evaluation Service        |
+-----------------------------------+--------------------+--------------------+---------------------+
                                    |                    |                    |
                                    v                    v                    v
                   +----------------+---+  +-------------+------+  +----------+---------+
                   | MongoDB 7.0 (Mongoose)|  | Redis 7 & BullMQ     |  | Qdrant Vector DB   |
                   | ├── Users             |  | ├── Ingestion Queue  |  | (Port 6333)        |
                   | ├── Documents         |  | ├── Chat Queue       |  | ├── 768-dim Vectors|
                   | ├── Conversations     |  | ├── Redis Pub/Sub    |  | └── Multi-Tenant   |
                   | └── Messages          |  | └── Query LRU Cache  |  |     Payload Scoping|
                   +--------------------+--+  +----------+-----------+  +--------------------+
                                                         |
                                                         v
                                              +----------+-----------+
                                              | BullMQ Worker Pool   |
                                              | ├── Ingestion Worker |
                                              | └── Chat Worker      |
                                              +----------------------+
```

---

## 🌟 Key Enterprise Features

### 1. Clean Architecture & Separation of Concerns
- **Core Layer (`src/core/`)**: Structured logging with Pino, RFC-compliant domain error hierarchy (`AppError`, `ValidationError`, `AuthError`, `NotFoundError`).
- **Domain Layer (`src/domain/`)**: Pure domain models (`SafeUser`, `Citation`, `DocumentChunk`, `SearchResult`) and repository interfaces (`IUserRepository`, `IDocumentRepository`, `IConversationRepository`).
- **Application Layer (`src/application/`)**: Isolated, testable use cases for authentication, document parsing, and retrieval.
- **Infrastructure Layer (`src/infrastructure/`)**: External adapters including MongoDB Mongoose models, Qdrant client, local fallback vector store, and BullMQ producers.
- **Presentation Layer (`src/controllers/`, `src/routes/`)**: Express 5 routing, input validation, and streaming SSE responses.

### 2. Enterprise Security Hardening
- **Helmet Protection**: Strict Content Security Policy (CSP) headers, HTTP Strict Transport Security (HSTS, max-age: 1 year, preload), frameguard clickjacking defenses, and cross-site scripting filters.
- **CORS Whitelist**: Controlled cross-origin access configured via `CORS_ALLOWED_ORIGINS`.
- **Upload Extension Filter**: Multer rejects non-document extensions (`.pdf`, `.txt`, `.md`, `.markdown`, `.json`, `.csv`) at the middleware boundary before files reach disk storage.
- **Admin Queue Protection**: The visual queue monitoring dashboard at `/admin/queues` is guarded by JWT authentication checks.

### 3. Multi-Tenant User Segregation & Security
- **Multi-Tenant Scoping**: All database queries, Qdrant payload filters, BM25 indices, and query cache keys enforce strict `userId` scoping. Users can never view or search another user's documents.
- **Cryptographic Security**: Passwords hashed using high-entropy `scrypt` with a 16-byte cryptographically secure random salt and 64-byte key length.
- **JWT Authentication**: HMAC-SHA256 bearer tokens with configurable expiration (`JWT_EXPIRES_IN_SECONDS`).

### 4. Interactive Web UI & Sessions Drawer
- Modern dark-mode single-page application hosted directly on port 3000.
- **Segmented Sidebar Navigation**: Switch between **📚 Knowledge Base** (file dropzone, file list, delete) and **💬 Saved Chat Sessions**.
- **Historical Session Loading**: Click past conversations to load full historical turns with source citations.
- **`+ New Chat` Dialogues**: Start fresh sessions with clear active session badges.
- **One-Click Cascade Deletion**: Delete conversation sessions and cascaded message history with immediate UI updates.

### 5. Persistent Multi-Turn Chat Sessions
- **MongoDB Schema Design**:
  - `ConversationModel`: Tracks `conversationId`, `userId`, `title`, `llmProvider`, `vectorStore`, with compound index `{ userId: 1, updatedAt: -1 }`.
  - `MessageModel`: Persists individual turns (`user` vs `assistant`), text content, and verified citations with compound index `{ conversationId: 1, createdAt: 1 }`.
- **Conversational Memory Injection**: Multi-turn historical context is automatically retrieved and supplied to the LLM to answer follow-up queries coherently.

### 6. Two-Stage Advanced RAG Retrieval & Reranking
- **Stage 1 (High Recall)**: Retrieves a 16-candidate pool using **Dense Semantic Search** (Qdrant) combined with **Sparse Lexical Search** (BM25) fused via **Reciprocal Rank Fusion (RRF, $k=60$)**.
- **Stage 2 (High Precision)**: Precision Cross-Encoder reranker re-scores candidates based on exact phrase matches, token coverage ($35\%$), contiguous bigram co-occurrence ($20\%$), and early-mention density ($10\%$), with seamless fallback to **Cohere Rerank API** (`rerank-v3.5`).

### 7. Hierarchical Parent-Child Chunking (Small-to-Big Retrieval)
- **Child Chunks (250–300 chars)**: Indexed into Qdrant vector space and BM25 for laser-focused semantic matching.
- **Parent Chunks (1000–1200 chars)**: Preserve full paragraph and section coherence.
- **Small-to-Big Retrieval**: When child chunks match during retrieval, `formatContext` automatically expands them to their deduplicated parent context blocks before feeding the LLM prompt.

### 8. Automated RAG Quality & Evaluation Suite (`/api/eval`)
- Benchmark framework evaluating RAG systems against the classic **RAG Triad**:
  - **Context Recall**: Percentage of ground-truth reference context captured in citations.
  - **Context Precision**: Rank-discounted signal-to-noise ratio of retrieved chunks.
  - **Answer Faithfulness**: Sentence-level claim verification against retrieved context to eliminate hallucinations.
  - **Answer Relevance**: Semantic alignment and intent coverage between user question and generated answer.
- Automated test command: `npm run test:eval`.

### 9. Multi-Provider LLM & Embedding Flexibility
- **OpenAI**: First-class support for `gpt-4o-mini` (default), `gpt-4o`, and `o1-mini` with 768-dimensional reduced embeddings (`text-embedding-3-small`, `text-embedding-3-large`) for unified Qdrant schema compatibility.
- **Google Gemini**: Support for `gemini-1.5-flash` and `text-embedding-004`.
- **Ollama (100% Local & Free)**: Offline inference via `llama3.2` and `nomic-embed-text` with deterministic offline resilience fallback.
- Dynamic runtime switching per request without backend restarts.

### 10. Asynchronous Job Queues & Worker Scaling
- **BullMQ + Redis 7**: Document extraction, recursive chunking, and embedding generation are offloaded to background worker threads.
- **Redis Pub/Sub Streaming**: Decoupled worker processes stream inference deltas directly to client SSE connections.
- **Bull-Board Visual Dashboard**: Full visibility into active, waiting, completed, and failed jobs at `/admin/queues`.
- **Synchronous Fallback**: Gracefully executes direct synchronous ingestion if Redis is offline.

---

## 🔬 Two-Stage Retrieval & Small-to-Big Pipeline

```
[User Document Upload]
        |
        v
[Text Extraction (pdf-parse / text parser)]
        |
        v
[Hierarchical Chunker]
  ├── Creates Parent Chunks (1000 chars) -> Assigned parentId & parentText
  └── Splits into Child Chunks (250 chars) -> Links to parentId
        |
        v
[Index Child Chunks into Vector Store (Qdrant) & Sparse Index (BM25)]
-------------------------------------------------------------------------
[User Query: "What is our database retention policy?"]
        |
        v
[Stage 1: High-Recall Candidate Retrieval]
  ├── Dense Vector Cosine Search (Qdrant) -> Top 16 candidate child chunks
  ├── Sparse Lexical BM25 Search (In-Memory) -> Top 16 candidate child chunks
  └── Reciprocal Rank Fusion (RRF, k=60) -> Fused candidate list
        |
        v
[Stage 2: Precision Cross-Encoder Reranking]
  ├── Cross-Score Token Interaction (exact phrase boost, bigram overlap, density)
  └── Cohere Rerank API fallback (if COHERE_API_KEY configured) -> Reranked Top 4
        |
        v
[Context Expansion (Small-to-Big)]
  └── Replaces child chunks with deduplicated Parent Text blocks
        |
        v
[LLM Streaming Generation via Server-Sent Events (SSE)]
  ├── Emits verified citations accordion
  └── Streams response tokens in real-time
```

---

## 📁 Project Structure

```
├── .github/
│   └── workflows/
│       └── ci.yml                        # GitHub Actions CI/CD matrix pipeline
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
│   │   ├── auth.controller.ts            # Register, login, me, logout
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
├── tests/                                # 4-Tier Automated Testing Pyramid (23 test suites)
│   ├── unit/                             # Crypto, BM25, RRF, Chunker, Hierarchical, Reranker, OpenAI, Eval
│   ├── integration/                      # MongoDB Repositories, Qdrant, Cache, Conversations, User Store
│   ├── api/                              # Auth, Documents, Rate Limiter, Health, Conversations, Eval
│   └── e2e/                              # Complete Multi-User Isolation Lifecycle
├── Dockerfile                            # Multi-stage production Dockerfile
├── .dockerignore                         # Optimized container build exclusions
├── docker-compose.yml                    # Multi-container orchestration
└── package.json                          # Scripts & dependencies
```

---

## 💻 Interactive Web UI

The platform includes a built-in interactive single-page interface accessible at `http://localhost:3000`:

1. **Header Controls**:
   - Dynamic **LLM & Embeddings** dropdown (`Ollama Local`, `Google Gemini`, `OpenAI GPT-4o-mini`, `OpenAI GPT-4o`, `OpenAI o1-mini`).
   - Dynamic **Vector Database** dropdown (`Qdrant Port 6333`, `Local Persistent Store`).
   - User Profile / Auth Modal button (`Sign In / Register`).
   - Direct link to **📊 Queues** dashboard (`/admin/queues`).
2. **Provider Health Status Banner**:
   - Live connectivity pills indicating real-time status of Queue system, LLM provider, and Vector database.
3. **Sidebar Segmented Tabs**:
   - **📚 Documents Tab**: Drag-and-drop file upload zone, active upload progress bar, and knowledge base document table with delete controls.
   - **💬 Chat Sessions Tab**: List of saved conversations with timestamps, active conversation highlight, `+ New` button, and cascade delete.
4. **Chat Section**:
   - Active session title and badge.
   - Real-time Server-Sent Events (SSE) token streaming.
   - Verified source citation accordion displaying chunk source, match percentage, and text excerpt.

---

## 📡 API Endpoints Reference

### Authentication Endpoints (`/api/auth`)

| Method | Endpoint | Description | Auth Required |
| :--- | :--- | :--- | :--- |
| `POST` | `/api/auth/register` | Register new user (`username`, `password`, `email`, `displayName`) | No |
| `POST` | `/api/auth/login` | Login and receive JWT bearer token + auth cookie | No |
| `GET` | `/api/auth/me` | Fetch authenticated user profile | Yes (Bearer) |
| `POST` | `/api/auth/logout` | Clear session auth cookie | Yes (Bearer) |

### Document Management Endpoints (`/api/documents`)

| Method | Endpoint | Description | Auth Required |
| :--- | :--- | :--- | :--- |
| `POST` | `/api/documents/upload` | Upload document (`multipart/form-data`) for asynchronous ingestion | Yes (Bearer) |
| `GET` | `/api/documents` | List indexed documents for the authenticated user | Yes (Bearer) |
| `DELETE` | `/api/documents/:documentId` | Delete document metadata, vector points, and BM25 index | Yes (Bearer) |

### Conversation Session Endpoints (`/api/conversations`)

| Method | Endpoint | Description | Auth Required |
| :--- | :--- | :--- | :--- |
| `POST` | `/api/conversations` | Create a new named conversation session | Yes (Bearer) |
| `GET` | `/api/conversations` | List all conversation sessions for the authenticated user | Yes (Bearer) |
| `GET` | `/api/conversations/:id` | Get conversation details and complete message history | Yes (Bearer) |
| `DELETE` | `/api/conversations/:id` | Delete conversation and cascade-delete all its messages | Yes (Bearer) |
| `GET` | `/api/conversations/:id/messages` | Retrieve only message history for a conversation | Yes (Bearer) |

### Query & Streaming Chat Endpoints (`/api/query`)

| Method | Endpoint | Description | Auth Required |
| :--- | :--- | :--- | :--- |
| `POST` | `/api/query/search` | Execute hybrid search and reranking; returns raw chunks | Yes (Bearer) |
| `POST` | `/api/query/chat` | Server-Sent Events (SSE) streaming chat answer with citations | Yes (Bearer) |

### RAG Evaluation Endpoints (`/api/eval`)

| Method | Endpoint | Description | Auth Required |
| :--- | :--- | :--- | :--- |
| `POST` | `/api/eval/benchmark` | Run automated benchmark suite and generate RAG Triad report | Yes (Bearer) |
| `POST` | `/api/eval/query` | Evaluate a single ad-hoc query for Faithfulness, Recall, & Relevance | Yes (Bearer) |

### System & Operations Endpoints

| Method | Endpoint | Description | Auth Required |
| :--- | :--- | :--- | :--- |
| `GET` | `/health` | Kubernetes / Docker liveness probe (`ok`, uptime, service states) | No |
| `GET` | `/api/status` | Connectivity diagnostics for Gemini, Ollama, Qdrant, & Redis | No |
| `GET` | `/api/jobs/:jobId` | Poll status of background ingestion job | Yes (Bearer) |
| `GET` | `/admin/queues` | Bull-Board background queue monitoring dashboard | Yes (Bearer/Admin) |

---

## ⚙️ Environment Configuration

Configuration is loaded from `.env` and strictly validated at application startup using **Zod** (`src/config/app.config.ts`).

| Variable Name | Default Value | Description |
| :--- | :--- | :--- |
| `PORT` | `3000` | HTTP port for the Express application |
| `NODE_ENV` | `development` | Environment mode (`development`, `production`, `test`) |
| `CORS_ALLOWED_ORIGINS` | `*` | Comma-separated list of allowed origins or `*` |
| `DEFAULT_LLM_PROVIDER` | `ollama` | Default LLM provider (`ollama`, `gemini`, `openai`) |
| `DEFAULT_VECTOR_STORE` | `qdrant` | Default vector store (`qdrant`, `local`) |
| `MONGODB_URI` | `mongodb://127.0.0.1:27017/rag_db` | MongoDB connection string |
| `REDIS_HOST` | `127.0.0.1` | Redis host |
| `REDIS_PORT` | `6379` | Redis port |
| `REDIS_PASSWORD` | `""` | Redis authentication password |
| `QDRANT_URL` | `http://127.0.0.1:6333` | Qdrant REST API endpoint |
| `QDRANT_COLLECTION` | `rag_documents` | Qdrant collection name |
| `OPENAI_API_KEY` | `""` | OpenAI API key for GPT-4o and embeddings |
| `OPENAI_CHAT_MODEL` | `gpt-4o-mini` | Default OpenAI chat model (`gpt-4o-mini`, `gpt-4o`, `o1-mini`) |
| `OPENAI_EMBED_MODEL` | `text-embedding-3-small` | OpenAI 768-dim reduced embedding model |
| `GEMINI_API_KEY` | `""` | Google Gemini API key |
| `GEMINI_CHAT_MODEL` | `gemini-1.5-flash` | Gemini chat model |
| `GEMINI_EMBED_MODEL` | `text-embedding-004` | Gemini embedding model |
| `OLLAMA_BASE_URL` | `http://127.0.0.1:11434` | Ollama daemon endpoint |
| `OLLAMA_CHAT_MODEL` | `llama3.2` | Ollama chat model |
| `OLLAMA_EMBED_MODEL` | `nomic-embed-text` | Ollama embedding model |
| `COHERE_API_KEY` | `""` | Optional Cohere API key for reranking |
| `JWT_SECRET` | *(Default test secret)* | HMAC-SHA256 secret key for signing tokens |
| `JWT_EXPIRES_IN_SECONDS` | `604800` | Token validity duration in seconds (7 days) |

---

## 🚀 Quickstart & Operations

### 1. Prerequisites
- **Node.js**: `20.x` or `22.x` LTS.
- **Docker & Docker Compose**: v24+ for service containerization.
- **Ollama** *(Optional for local LLMs)*: Download from [https://ollama.com](https://ollama.com).

### 2. Setup
```bash
# Clone the repository
git clone <repo-url>
cd RAG

# Install dependencies
npm install

# Configure environment
cp .env.example .env
```

### 3. Launch Infrastructure Services
```bash
# Start MongoDB, Qdrant, and Redis containers
npm run services:up

# Or start services individually:
npm run mongo:up     # MongoDB on 27017
npm run qdrant:up    # Qdrant on 6333
npm run redis:up     # Redis on 6379
```

### 4. Run the Application
```bash
# Terminal 1: Start API server in watch mode
npm run dev

# Terminal 2: Start BullMQ background worker in watch mode
npm run worker
```

Open `http://localhost:3000` to access the interactive web interface, or `http://localhost:3000/admin/queues` for the queue dashboard.

---

## 🐳 Docker Deployment

The application features a production-grade multi-stage `Dockerfile`:
- **Stage 1 (Builder)**: Uses `node:20-alpine` to install build dependencies, compile TypeScript with `tsc --noEmit`, and bundle ESM distributions (`dist/server.js`, `dist/workers.js`).
- **Stage 2 (Runner)**: Minimal `node:20-alpine` runtime installing only production dependencies (`--omit=dev`), executing under a dedicated non-root `node` user.

```bash
# Build multi-stage production container images
npm run docker:build

# Launch entire production stack (MongoDB, Qdrant, Redis, API Server, Worker)
npm run docker:up

# Gracefully stop all container services
npm run docker:down
```

---

## 🧪 4-Tier Testing Pyramid

The codebase enforces a comprehensive 4-tier testing pyramid using **Vitest** and **Supertest** covering **23 test suites and 80 automated tests** with 100% pass rate:

```
                       / \
                      /   \      Tier 4: E2E Tests (4)
                     / E2E \     - Complete Multi-User RAG Isolation Lifecycle
                    /-------\
                   /   API   \   Tier 3: API Contract Tests (21)
                  / Contracts \  - Auth, Upload, Search, Rate Limiter, Conversations, Eval
                 /-------------\
                /  Integration  \ Tier 2: Integration Tests (14)
               /   Repositories  \ - MongoDB Repositories, Qdrant, Cache, Conversations, User Store
              /-------------------\
             /     Unit Tests      \ Tier 1: Fast Unit Tests (41)
            /   Pure Math & Models  \ - Scrypt Crypto, BM25, RRF, Chunker, Hierarchical, Reranker, OpenAI, Eval
           +-------------------------+
```

### Running Tests
```bash
# Run complete test suite (23 suites, 80 tests)
npm test

# Run RAG Triad evaluation benchmark
npm run test:eval

# Run specific test tiers
npm run test:unit          # Tier 1: Fast Unit Tests
npm run test:integration   # Tier 2: Integration & Database Tests
npm run test:api           # Tier 3: API Contract Tests
npm run test:e2e           # Tier 4: End-to-End User Lifecycle Tests
```

---

## 🔒 Security & Compliance

- **Multi-Tenant Isolation**: Every database query, vector search, sparse keyword lookup, and cache entry enforces `userId` scoping.
- **Hardened HTTP Headers**: Strict Helmet CSP directives, HSTS (1 year), and X-Frame-Options clickjacking protection.
- **Upload Sanitization**: Multer middleware whitelist validates file extensions before writing to disk.
- **Protected Queue Dashboard**: Bull-Board `/admin/queues` guarded by JWT bearer authentication checks.
- **Cryptographic Standards**: Scrypt password hashing with high-entropy salt and HMAC-SHA256 JWT tokens.

---

<p align="center">
  <strong>Multi-Provider Enterprise RAG Platform</strong><br>
  <em>Authored by Narendra | Enterprise RAG Studio 2026</em>
</p>
