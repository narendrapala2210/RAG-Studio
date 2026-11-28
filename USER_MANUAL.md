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
5. [Document Ingestion Engine](#5-document-ingestion-engine)
6. [Hybrid Retrieval & Real-Time Streaming Chat](#6-hybrid-retrieval--real-time-streaming-chat)
7. [Multi-Provider & Vector Database Management](#7-multi-provider--vector-database-management)
8. [Monitoring, Bull-Board & Operations](#8-monitoring-bull-board--operations)
9. [Testing Pyramid & Quality Assurance](#9-testing-pyramid--quality-assurance)
10. [Troubleshooting & Frequently Asked Questions](#10-troubleshooting--frequently-asked-questions)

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
| **LLM Provider**| `DEFAULT_LLM_PROVIDER` | `ollama` | Active default LLM (`ollama` or `gemini`) |
| | `OLLAMA_BASE_URL` | `http://127.0.0.1:11434`| HTTP API endpoint for local Ollama daemon |
| | `OLLAMA_CHAT_MODEL` | `llama3.2` | Model tag for conversational generation |
| | `OLLAMA_EMBED_MODEL`| `nomic-embed-text` | Model tag for generating embeddings |
| | `GEMINI_API_KEY` | *(Optional)* | Google AI Studio API key for Gemini models |

---

## 4. User Authentication & Multi-Tenant Data Isolation

The platform enforces strict multi-tenant boundary isolation. Every document, vector chunk, BM25 keyword index, and cached query is scoped directly to a verified `userId`.

### 4.1 Authentication Workflow
1. **User Registration**:
   Send a `POST` request to `/api/auth/register` with:
   ```json
   {
     "username": "narendra_admin",
     "email": "narendra@example.com",
     "password": "StrongPassword123!",
     "displayName": "Narendra"
   }
   ```
   - Passwords are encrypted using **Node.js crypto scrypt** with a cryptographically secure 16-byte salt.
   - The user record is created in MongoDB (`UserModel`) and assigned an immutable `userId` (e.g. `usr_a1b2c3d4`).
   - A signed JWT token is issued in response.

2. **User Login**:
   Send a `POST` request to `/api/auth/login`:
   ```json
   {
     "username": "narendra_admin",
     "password": "StrongPassword123!"
   }
   ```
   - On successful verification, a JWT Bearer token is returned:
     ```json
     {
       "success": true,
       "token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
       "user": {
         "id": "usr_a1b2c3d4",
         "username": "narendra_admin",
         "email": "narendra@example.com",
         "role": "user"
       }
     }
     ```

3. **Authenticating Subsequent Requests**:
   Attach the header:
   ```http
   Authorization: Bearer <your_jwt_token>
   ```
   The `authMiddleware` extracts the token, verifies the signature, and injects `req.userContext = { userId: "usr_a1b2c3d4", ... }` into all downstream controllers.

---

## 5. Document Ingestion Engine

### 5.1 Supported File Formats
- **Portable Document Format (`.pdf`)**: Parsed via `pdf-parse`.
- **Markdown (`.md`)**: Full markdown document parsing.
- **Plain Text (`.txt`)**: Text and logs.
- **Structured Data (`.json`, `.csv`)**: Structured records and tables.

### 5.2 Ingestion Pipeline Stages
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

## 6. Hybrid Retrieval & Real-Time Streaming Chat

### 6.1 Hybrid Search (Dense + Sparse with RRF)
Pure vector search can struggle with exact acronyms, IDs, or model numbers; pure keyword search struggles with conceptual semantics. The platform uses **Hybrid Search**:
1. **Dense Semantic Search**: Calculates cosine similarity against Qdrant vector space.
2. **Sparse Lexical Search**: Calculates BM25 frequency-inverse document frequency over user chunks.
3. **Reciprocal Rank Fusion (RRF)**: Merges the ranked candidate lists using:
   $$RRF\_Score(d) = \sum_{m \in M} \frac{1}{60 + rank_m(d)}$$
   The fused list is sorted by rank score, delivering optimal precision.

### 6.2 Real-Time SSE Token Streaming
Clients initiate streaming via `POST /api/query/chat`:
- `event: init`: Returns question metadata and cache status.
- `event: citations`: Sends array of verified document source excerpts with similarity percentages.
- `event: delta`: Streams generated tokens sequentially for a real-time typewriter experience.
- `event: done`: Emits final execution statistics (tokens generated, latency in ms).

---

## 7. Multi-Provider & Vector Database Management

### 7.1 LLM Providers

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

### 7.2 Vector Store Engines

#### Qdrant (Default Enterprise Engine)
- Multi-threaded, scalable vector similarity search engine written in Rust.
- Automatic collection provisioning (`rag_documents`).
- Access live web visual dashboard: **`http://localhost:6333/dashboard`**.

#### Local Persistent Store (Resilience Fallback)
- File-based JSON vector storage stored at `./data/local_vectors.json`.
- Zero configuration, zero external service dependency.

---

## 8. Monitoring, Bull-Board & Operations

### 8.1 Bull-Board Background Queue Dashboard
When Redis is running, Bull-Board is automatically mounted at:
```
http://localhost:3000/admin/queues
```
Features:
- Live view of Ingestion and Chat job queues.
- Real-time progress bar (extracting $\to$ chunking $\to$ embedding $\to$ indexing).
- Retry failed jobs with one click.
- Clean up completed or stalled job records.

### 8.2 Health Checks & Probes
- **`/health`**: Returns JSON status of core services:
  ```json
  {
    "status": "ok",
    "uptime": 124.5,
    "timestamp": "2026-11-28T11:15:00.000Z",
    "environment": "development",
    "services": {
      "mongodb": "connected",
      "redis": "connected",
      "defaultVectorStore": "qdrant"
    }
  }
  ```
- **`/api/status`**: Detailed connectivity status for Gemini, Ollama, and Qdrant.

---

## 9. Testing Pyramid & Quality Assurance

The codebase includes an enterprise 4-tier testing pyramid using **Vitest** and **Supertest**:

```
                       / \
                      /   \      Tier 4: E2E Tests (4)
                     / E2E \     - Full Multi-User RAG Isolation Lifecycle
                    /-------\
                   /   API   \   Tier 3: API Contract Tests (13)
                  / Contracts \  - Auth, Upload, Search, Rate Limiter
                 /-------------\
                /  Integration  \ Tier 2: Integration Tests (10)
               /   Repositories  \ - MongoDB Repositories, Qdrant, Cache
              /-------------------\
             /     Unit Tests      \ Tier 1: Fast Unit Tests (28)
            /   Pure Math & Models  \ - Scrypt Crypto, BM25, RRF, Chunker
           +-------------------------+
```

Run test commands:
```bash
# Execute entire test suite
npm test

# Execute specific tiers
npm run test:unit          # Tier 1: Unit
npm run test:integration   # Tier 2: Integration
npm run test:api           # Tier 3: API Contracts
npm run test:e2e           # Tier 4: End-to-End
```

---

## 10. Troubleshooting & Frequently Asked Questions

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
