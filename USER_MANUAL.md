# 📘 Multi-Provider Enterprise RAG Platform
## Comprehensive User Manual & Operations Guide

**Author:** Narendra  
**System:** Multi-Provider Enterprise RAG Studio  
**Version:** 1.0.0 (Production Grade)  
**Date:** November 2026  
**License:** Enterprise / MIT  

---

## 📑 Table of Contents
1. [Executive Summary & Architecture](#1-executive-summary--architecture)
2. [Prerequisites & System Setup](#2-prerequisites--system-setup)
3. [Configuration & Environment Variables](#3-configuration--environment-variables)
4. [User Authentication & Multi-Tenant Data Isolation](#4-user-authentication--multi-tenant-data-isolation)
5. [Visual User Interface Guide & Application Walkthrough](#5-visual-user-interface-guide--application-walkthrough)
   - [5.1 Screen 1: Main Studio Dashboard Overview](#51-screen-1-main-studio-dashboard-overview)
   - [5.2 Screen 2: User Authentication & Profile Modal](#52-screen-2-user-authentication--profile-modal)
   - [5.3 Screen 3: Document Ingestion & Knowledge Base Management](#53-screen-3-document-ingestion--knowledge-base-management)
   - [5.4 Screen 4: Real-Time Streaming Chat & Citations Drawer](#54-screen-4-real-time-streaming-chat--citations-drawer)
   - [5.5 Screen 5: Bull-Board Queue Monitoring Dashboard (`/admin/queues`)](#55-screen-5-bull-board-queue-monitoring-dashboard-adminqueues)
   - [5.6 Screen 6: Enterprise System Health & Diagnostics](#56-screen-6-enterprise-system-health--diagnostics)
6. [Document Ingestion Engine Architecture](#6-document-ingestion-engine-architecture)
7. [Hybrid Retrieval, Reranking & Real-Time Streaming Chat](#7-hybrid-retrieval-reranking--real-time-streaming-chat)
8. [Persistent Chat Sessions & Conversational Memory](#8-persistent-chat-sessions--conversational-memory)
9. [Multi-Provider & Vector Database Management](#9-multi-provider--vector-database-management)
10. [Full-Stack Containerization & Docker Operations](#10-full-stack-containerization--docker-operations)
11. [Monitoring, Bull-Board & Operations](#11-monitoring-bull-board--operations)
12. [Testing Pyramid & Quality Assurance](#12-testing-pyramid--quality-assurance)
13. [Troubleshooting & Frequently Asked Questions](#13-troubleshooting--frequently-asked-questions)

---

## 1. Executive Summary & Architecture

The **Multi-Provider Enterprise RAG Platform** is an enterprise-grade Retrieval-Augmented Generation (RAG) platform built on **Node.js, Express 5, and TypeScript** adopting **Clean Architecture** patterns.

The system addresses the core challenges of enterprise knowledge retrieval:
- **Asynchronous Ingestion**: Heavy document parsing, text chunking, and vector embedding are offloaded to **BullMQ** workers powered by **Redis 7**, eliminating HTTP timeout bottlenecks.
- **Enterprise Persistence**: Authentication records and document metadata are stored in **MongoDB** via **Mongoose** with automatic indexing and connection pooling.
- **Enterprise Vector Search**: Uses **Qdrant** as the primary vector database engine with cosine similarity and UUID point mapping.
- **Hybrid Retrieval (Dense + Sparse)**: Combines dense vector semantics with sparse **BM25** keyword search using **Reciprocal Rank Fusion (RRF)** for high-precision recall.
- **Multi-Tenant Isolation**: Strict user-level segregation ensures that users only ever search and retrieve their own indexed documents.
- **Real-Time Streaming**: Server-Sent Events (SSE) stream tokens with typewriter effects while providing verified source citations.

```
                           +---------------------------+
                           |  Interactive Web Client   |
                           +-------------+-------------+
                                         |
                                         v
                           +---------------------------+
                           |     Express 5 Server      |
                           |   (Clean Architecture)    |
                           +---+---------+---------+---+
                               |         |         |
                  +------------+         |         +------------+
                  v                      v                      v
         +-----------------+   +-----------------+    +-----------------+
         | MongoDB 7.0     |   | Redis 7 BullMQ  |    | Qdrant Vector   |
         | (Auth & Docs)   |   | (Queue & Cache) |    | (Port 6333)     |
         +-----------------+   +--------+--------+    +-----------------+
                                        |
                                        v
                               +-----------------+
                               | Ingestion & Chat|
                               | Worker Cluster  |
                               +-----------------+
```

---

## 2. Prerequisites & System Setup

### 2.1 Hardware & Software Prerequisites
- **Operating System**: Linux (Ubuntu 22.04+), macOS (13+), or Windows 10/11 with WSL2 / Docker Desktop.
- **Node.js**: Version `20.x` or `22.x` LTS.
- **Docker & Docker Compose**: Docker v24+ for container orchestration.
- **Ollama** *(Optional for local offline LLMs)*: Download from [https://ollama.com](https://ollama.com).

### 2.2 Starting Infrastructure Services via Docker Compose
All external infrastructure dependencies (MongoDB, Qdrant, and Redis) are orchestrated through `docker-compose.yml`.

Run the automated convenience script:
```bash
# Launch MongoDB, Qdrant, and Redis in background
npm run services:up
```

Individual service lifecycle commands:
- **MongoDB** *(Port 27017)*:
  ```bash
  npm run mongo:up    # Start MongoDB container
  npm run mongo:down  # Stop MongoDB container
  ```
- **Qdrant Vector DB** *(Port 6333)*:
  ```bash
  npm run qdrant:up    # Start Qdrant container
  npm run qdrant:down  # Stop Qdrant container
  ```
- **Redis 7 & BullMQ** *(Port 6379)*:
  ```bash
  npm run redis:up    # Start Redis container
  npm run redis:down  # Stop Redis container
  ```

---

## 3. Configuration & Environment Variables

All configuration is loaded from `.env` and strictly validated at application startup using **Zod** schema validation (`src/config/app.config.ts`).

### 3.1 Key Environment Variables Reference Table

| Category | Variable Name | Default Value | Description |
| :--- | :--- | :--- | :--- |
| **Server** | `PORT` | `3000` | HTTP port for the Express application |
| | `NODE_ENV` | `development` | Environment mode (`development` or `production`) |
| **Security** | `JWT_SECRET` | *(Required in prod)* | HMAC-SHA256 secret key for signing tokens |
| | `JWT_EXPIRES_IN` | `24h` | Validity duration of authentication bearer tokens |
| **Database** | `MONGODB_URI` | `mongodb://127.0.0.1:27017/rag_db` | Connection string for MongoDB Mongoose |
| **Vector DB** | `DEFAULT_VECTOR_STORE` | `qdrant` | Primary default vector store (`qdrant` or `local`) |
| | `QDRANT_URL` | `http://127.0.0.1:6333` | Host URL for Qdrant vector engine |
| | `QDRANT_COLLECTION`| `rag_documents` | Collection name for chunk vector points |
| **Queue & Cache** | `REDIS_HOST` | `127.0.0.1` | Redis host for BullMQ queues and pub/sub |
| | `REDIS_PORT` | `6379` | Redis TCP connection port |
| **LLM Provider**| `DEFAULT_LLM_PROVIDER` | `ollama` | Active default LLM (`ollama`, `gemini`, `openai`) |
| | `OLLAMA_BASE_URL` | `http://127.0.0.1:11434`| HTTP API endpoint for local Ollama daemon |
| | `OLLAMA_CHAT_MODEL` | `llama3.2` | Model tag for conversational generation |
| | `OLLAMA_EMBED_MODEL`| `nomic-embed-text` | Model tag for generating embeddings |
| | `GEMINI_API_KEY` | *(Optional)* | Google AI Studio API key for Gemini models |
| | `OPENAI_API_KEY` | *(Optional)* | OpenAI API key for GPT models |
| | `OPENAI_CHAT_MODEL`| `gpt-4o-mini` | Chat model (`gpt-4o-mini`, `gpt-4o`, `o1-mini`) |
| | `OPENAI_EMBED_MODEL`| `text-embedding-3-small`| Embedding model (768-dim reduced) |

---

## 4. User Authentication & Multi-Tenant Data Isolation

The platform enforces strict multi-tenant boundary isolation. Every document, vector chunk, BM25 keyword index, and cached query is scoped directly to a verified `userId`.

### 4.1 Authentication Workflow
1. **User Registration (`POST /api/auth/register`)**:
   ```json
   {
     "username": "narendra_admin",
     "email": "narendra@example.com",
     "password": "StrongPassword123!",
     "displayName": "Narendra"
   }
   ```
2. **User Login (`POST /api/auth/login`)**:
   - Generates signed JWT token with scrypt verification.
3. **Token Usage**:
   - Client sends `Authorization: Bearer <token>` on all requests.

---

## 5. Visual User Interface Guide & Application Walkthrough

The platform features an intuitive, single-page web studio (`public/index.html`) paired with the **Bull-Board** queue management dashboard (`/admin/queues`).

---

### 5.1 Screen 1: Main Studio Dashboard Overview

![Main Studio Dashboard](docs/images/01_main_studio_dashboard.png)

#### Interface Elements & Controls:
1. **Header Navigation Bar**:
   - **Logo & Title**: Indicates connection status and application title.
   - **LLM & Embeddings Selector**: Dropdown to toggle between **Ollama Local (llama3.2)** and **Google Gemini (gemini-1.5-flash)** on the fly.
   - **Vector Database Selector**: Toggle between **Qdrant (Port 6333)** and **Local Persistent Store**.
   - **Queues Button**: Direct link to open the Bull-Board queue monitoring interface in a new tab.
   - **User Profile Pill**: Displays active user (`👤 Narendra`) with one-click sign out.
   - **Refresh Status Button (🔄)**: Probes connectivity to Ollama, Gemini, Qdrant, and Redis.
2. **Status Banner**:
   - Four real-time indicators: **Queue Health**, **LLM Ready**, **Vector DB Connected**, and **MongoDB Active**.
3. **Two-Column Work Area**:
   - **Left Column**: Document upload dropzone and the Knowledge Base library.
   - **Right Column**: Conversational chat interface with quick query suggestions and streaming responses.

---

### 5.2 Screen 2: User Authentication & Profile Modal

![User Authentication Modal](docs/images/02_auth_modal.png)

#### How to Authenticate:
1. Click the **🔐 Sign In / Register** button in the top navigation header.
2. **Switching Tabs**: Toggle between **Sign In** (existing users) and **Create Account** (new registrations).
3. **Registration Fields**:
   - **Full Name**: Enter display name (e.g., `Narendra`).
   - **Email Address**: Corporate email for notifications.
   - **Username**: Unique identifier used across all data partitions.
   - **Password**: Minimum 8 characters. Passwords are automatically hashed using **scrypt (64-byte derived key)**.
4. **Multi-Tenant Protection**: Once logged in, all documents you upload and search queries you execute are isolated to your unique `userId`. Other users cannot see your data.

---

### 5.3 Screen 3: Document Ingestion & Knowledge Base Management

![Document Ingestion Engine](docs/images/03_document_ingestion_and_library.png)

#### How to Ingest Documents:
1. **Drag & Drop**: Drag files (`.pdf`, `.md`, `.txt`, `.json`, `.csv`) directly into the dotted upload box, or click to open the file browser.
2. **Background Queue Feedback**:
   - The UI immediately displays an active progress bar with the assigned **BullMQ Job ID** (e.g. `#job_7b9a4c12`).
   - The stage indicators update in real time: `Extracting Text` $\to$ `Recursive Chunking` $\to$ `Batch Embeddings` $\to$ `Upserting to Qdrant` $\to$ `Invalidate Cache`.
3. **Knowledge Base Table**:
   - Lists all indexed documents owned by your account.
   - Displays **Document ID**, **Filename**, **Chunk Count**, **Character Count**, and **Vector Store**.
   - **Delete Action (🗑)**: Instantly deletes the document record from MongoDB, deletes vectors from Qdrant, and removes entries from the BM25 lexical index.

---

### 5.4 Screen 4: Real-Time Streaming Chat & Citations Drawer

![Streaming Chat & Citations](docs/images/04_streaming_chat_and_citations.png)

#### How to Query & Verify Citations:
1. **Submitting a Query**:
   - Type your question in the bottom textarea (e.g., *"What are the core technical specifications and scaling limits of our RAG cluster?"*).
   - Alternatively, click any of the suggestion chips (`💡 Summarize`, `🔍 Vacation Policy`, `📐 Tech Stack`).
2. **Streaming Response**:
   - The response streams token-by-token via Server-Sent Events (SSE) with realistic typewriter pacing.
   - Latency metrics and generation speed (`tok/s`) are reported in the status bar.
3. **Inspecting Citations**:
   - Under each answer, expand the **▼ Sources Referenced** accordion.
   - Each citation displays the source **Filename**, **Chunk Number**, **Confidence Match Percentage** (e.g., `98% Match`), and the verbatim text snippet used to answer the question.

---

### 5.5 Screen 5: Bull-Board Queue Monitoring Dashboard (`/admin/queues`)

![Bull-Board Queue Dashboard](docs/images/05_bullboard_queues_dashboard.png)

#### Monitoring Asynchronous Operations:
- Navigate to **`http://localhost:3000/admin/queues`** or click **📊 Queues** in the Studio header.
- **Queue Selectors**: Switch between `ingestion_queue` (file parsing/chunking) and `chat_queue` (asynchronous LLM inferences).
- **Metric Cards**:
  - **Active**: Jobs currently being processed by background workers.
  - **Waiting**: Jobs awaiting an available worker thread.
  - **Completed**: Successfully finished jobs with duration metrics.
  - **Failed**: Jobs that encountered parsing or connection errors.
- **Job Controls**:
  - **Retry Failed**: Re-enqueue failed jobs without re-uploading documents.
  - **Clean Queue**: Purge completed job history to keep Redis memory footprint minimal.
  - **Inspect Payload**: Click any job row to view raw JSON inputs and execution results.

---

### 5.6 Screen 6: Enterprise System Health & Diagnostics

![System Health & Diagnostics](docs/images/06_system_health_diagnostics.png)

#### Health Probes & Status Verification:
- **Liveness Probe (`GET /health`)**:
  - Used by Kubernetes / Docker container orchestrators.
  - Checks if the Express process is responsive and returns service connectivity states:
    ```json
    {
      "status": "ok",
      "uptime": 248.5,
      "environment": "development",
      "services": {
        "mongodb": "connected",
        "redis": "connected",
        "defaultVectorStore": "qdrant"
      }
    }
    ```
- **Readiness Diagnostics (`GET /api/status`)**:
  - Probes live connections to Ollama daemon, Google Gemini API, and Qdrant vector database.

---

## 6. Document Ingestion Engine Architecture

### 6.1 Supported File Formats
- **Portable Document Format (`.pdf`)**: Parsed via `pdf-parse`.
- **Markdown (`.md`)**: Full markdown document parsing.
- **Plain Text (`.txt`)**: Text and logs.
- **Structured Data (`.json`, `.csv`)**: Structured records and tables.

### 6.2 Ingestion Pipeline Stages
1. **Upload & Staging**: Document is received via `multer` into a temporary staging folder (`./uploads/`).
2. **Metadata Registration**: A record is created in MongoDB with status `pending`.
3. **Queue Offloading**: When Redis is active, an ingestion task is pushed to BullMQ (`QUEUES.INGESTION`). The client immediately receives HTTP 202 with a `jobId`.
4. **Worker Processing**:
   - **Text Extraction**: Text is extracted and normalized.
   - **Recursive Chunking**: Text is split into segments based on paragraph, line break, and punctuation boundaries (`chunkSize: 800`, `chunkOverlap: 150`).
   - **Embedding Generation**: Vector embeddings (768 dimensions) are generated in batches.
   - **Vector Database Indexing**: Upserted into **Qdrant** with payload `{ documentId, userId, filename, text }`.
   - **Sparse BM25 Indexing**: Indexed into the in-memory sparse keyword engine.
   - **Cache Invalidation**: User query cache is cleared to reflect fresh content.
   - **Status Update**: MongoDB document status is updated to `indexed`.

---

## 7. Hybrid Retrieval, Reranking & Real-Time Streaming Chat

### 7.1 Hybrid Search (Dense + Sparse with RRF)
Pure vector search can struggle with exact acronyms, IDs, or model numbers; pure keyword search struggles with conceptual semantics. The platform uses **Hybrid Search**:
1. **Dense Semantic Search**: Calculates cosine similarity against Qdrant vector space.
2. **Sparse Lexical Search**: Calculates BM25 frequency-inverse document frequency over user chunks.
3. **Reciprocal Rank Fusion (RRF)**: Merges the ranked candidate lists into a high-recall candidate pool (16 chunks) using:
   $$RRF\_Score(d) = \sum_{m \in M} \frac{1}{60 + rank_m(d)}$$

### 7.2 Two-Stage Precision Reranking
To guarantee that the most relevant chunks are fed into the LLM context without hallucination:
- **Stage 1 (Candidate Retrieval)**: 16 candidate chunks retrieved via Dense + Sparse RRF.
- **Stage 2 (Cross-Encoder Reranking)**: The `RerankerService` computes fine-grained token-level cross-interaction scores between the user query and each candidate chunk:
  - Exact phrase matching boost ($1.0$ bonus)
  - Query token coverage ($35\%$ weight)
  - Contiguous bigram semantic co-occurrence ($20\%$ weight)
  - Positional early-mention density ($10\%$ weight)
  - Normalized stage 1 blend ($35\%$ weight)
  - Seamless fallback to **Cohere Rerank API** (`rerank-v3.5`) when `COHERE_API_KEY` is provided.

### 7.3 Real-Time SSE Token Streaming
Clients initiate streaming via `POST /api/query/chat`:
- `event: init`: Returns question metadata, active conversation ID, and cache status.
- `event: citations`: Sends array of verified document source excerpts with similarity percentages.
- `event: delta`: Streams generated tokens sequentially for a real-time typewriter experience.
- `event: done`: Emits final execution statistics (completion, conversationId).

---

## 8. Persistent Chat Sessions & Conversational Memory

### 8.1 Multi-Turn Memory Architecture
The platform provides persistent, multi-turn conversational chat sessions powered by MongoDB `conversations` and `messages` collections:
- **`ConversationModel`**: Tracks user conversation metadata (`conversationId`, `userId`, `title`, `llmProvider`, `vectorStore`).
- **`MessageModel`**: Persists each turn (`messageId`, `conversationId`, `userId`, `role`, `content`, `citations`).
- **Context Injection**: When a user replies in an existing conversation, recent turns are automatically loaded and formatted as conversational memory for RAG retrieval and LLM context synthesis.

### 8.2 Conversation REST API Endpoints

| Method | Endpoint | Description |
| :--- | :--- | :--- |
| `POST` | `/api/conversations` | Create a new named conversation session |
| `GET` | `/api/conversations` | List all conversations for the authenticated user |
| `GET` | `/api/conversations/:id` | Get conversation details and complete message history |
| `DELETE` | `/api/conversations/:id` | Delete conversation and cascade-delete all its messages |
| `GET` | `/api/conversations/:id/messages` | Retrieve only message history for a conversation |

---

## 9. Multi-Provider & Vector Database Management

### 8.1 LLM Providers

#### Ollama (Default Local Engine)
- Zero external network requests; complete privacy and data confidentiality.
- Default chat model: `llama3.2`
- Default embedding model: `nomic-embed-text`
- Ensure Ollama daemon is active (`ollama serve`).

#### Google Gemini Cloud
- Cloud-hosted model with high speed and large context windows.
- Default chat model: `gemini-1.5-flash`
- Default embedding model: `text-embedding-004`
- Set `GEMINI_API_KEY` in `.env`.

#### OpenAI Enterprise Cloud
- Multi-model intelligence supporting cutting-edge reasoning and low-latency chat:
  - `gpt-4o-mini`: Default high-speed, cost-effective inference for real-time streaming.
  - `gpt-4o`: Multimodal frontier intelligence for deep document synthesis and cross-referencing.
  - `o1-mini`: Specialized reasoning model optimized for STEM, code, and technical documents.
- 768-dimensional reduced embeddings (`text-embedding-3-small` and `text-embedding-3-large`) mapped directly into Qdrant collections.
- Configure `OPENAI_API_KEY` in `.env`.

### 9.2 Vector Store Engines

#### Qdrant (Default Enterprise Engine)
- Multi-threaded, scalable vector similarity search engine written in Rust.
- Automatic collection provisioning (`rag_documents`).
- Access live web visual dashboard: **`http://localhost:6333/dashboard`**.

#### Local Persistent Store (Resilience Fallback)
- File-based JSON vector storage stored at `./data/local_vectors.json`.
- Zero configuration, zero external service dependency.

---

## 10. Full-Stack Containerization & Docker Operations

The platform includes production-grade containerization with multi-stage builds:
- **Multi-Stage `Dockerfile`**:
  - **Stage 1 (Builder)**: Compiles TypeScript and produces bundled ESM artifacts (`dist/server.js`, `dist/workers.js`) using Node 20-alpine.
  - **Stage 2 (Runner)**: Minimal production runner with only production dependencies (`--omit=dev`), running under a secure non-root `node` user.
- **Full-Stack Orchestration (`docker-compose.yml`)**:
  - `mongodb`: Mongo 7.0 database container
  - `qdrant`: Qdrant vector database container
  - `redis`: Redis 7 alpine broker container
  - `api`: Express 5 API server container
  - `worker`: Background ingestion and chat inference worker container

### Docker Operational Commands
```bash
# Build multi-stage production container images
npm run docker:build

# Launch complete full-stack environment
npm run docker:up

# Gracefully stop all container services
npm run docker:down
```

---

## 11. Monitoring, Bull-Board & Operations

### 11.1 Bull-Board Background Queue Dashboard
When Redis is running, Bull-Board is automatically mounted at:
```
http://localhost:3000/admin/queues
```
Features:
- Live view of Ingestion and Chat job queues.
- Real-time progress bar (extracting $\to$ chunking $\to$ embedding $\to$ indexing).
- Retry failed jobs with one click.
- Clean up completed or stalled job records.

### 11.2 Health Checks & Probes
- **`/health`**: Returns JSON status of core services (MongoDB, Redis, Qdrant).
- **`/api/status`**: Detailed connectivity status for Gemini, Ollama, and Qdrant.

---

## 12. Testing Pyramid & Quality Assurance

The codebase includes an enterprise 4-tier testing pyramid using **Vitest** and **Supertest** covering 23 test suites and 80 automated tests:

```
                       / \
                      /   \      Tier 4: E2E Tests (4)
                     / E2E \     - Full Multi-User RAG Isolation Lifecycle
                    /-------\
                   /   API   \   Tier 3: API Contract Tests (21)
                  / Contracts \  - Auth, Upload, Search, Rate Limiter, Conversations, Eval
                 /-------------\
                /  Integration  \ Tier 2: Integration Tests (14)
               /   Repositories  \ - MongoDB Repositories, Qdrant, Cache, Conversations
              /-------------------\
             /     Unit Tests      \ Tier 1: Fast Unit Tests (41)
            /   Pure Math & Models  \ - Scrypt Crypto, BM25, RRF, Chunker, Hierarchical, Reranker, OpenAI, Eval
           +-------------------------+
```

Run test commands:
```bash
# Execute entire test suite (23 suites, 80 tests)
npm test

# Run RAG Triad evaluation benchmark
npm run test:eval

# Execute specific tiers
npm run test:unit          # Tier 1: Unit
npm run test:integration   # Tier 2: Integration
npm run test:api           # Tier 3: API Contracts
npm run test:e2e           # Tier 4: End-to-End
```

---

## 13. Troubleshooting & Frequently Asked Questions

### Q1: What happens if MongoDB is offline?
**A:** The platform includes **Repository Resilience**. `MongoUserRepository` automatically falls back to the embedded JSON user store (`./data/users.json`), allowing offline unit testing and development to continue uninterrupted without crashes.

### Q2: What happens if Redis is offline?
**A:** If Redis is down, the system logs an informative notice and switches to **Direct Synchronous Ingestion**. Files are parsed and indexed directly within the HTTP request cycle rather than enqueued.

### Q3: How do I resolve `connect ECONNREFUSED 127.0.0.1:6333`?
**A:** Qdrant is not running. Start it with:
```bash
npm run qdrant:up
```

### Q4: How do I resolve `connect ECONNREFUSED 127.0.0.1:27017`?
**A:** MongoDB is not running. Start it with:
```bash
npm run mongo:up
```

### Q5: Can I upload private documents without them being visible to other users?
**A:** Yes. All document uploads and searches are filtered strictly by the authenticated `userId`. Even if User B searches with identical keywords, Qdrant payload filters and MongoDB queries reject access to chunks owned by User A.

---

**Multi-Provider Enterprise RAG Platform**  
*Authored by Narendra | Enterprise RAG Studio 2026*
