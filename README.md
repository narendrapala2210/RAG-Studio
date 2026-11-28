# ⚡ Multi-Provider RAG Demo Studio

A modular, production-ready Retrieval-Augmented Generation (RAG) system built with **Node.js, Express, and TypeScript**.

Supports swappable LLM & embedding providers (**Google Gemini** & **Ollama Local**) and swappable vector databases (**Local Persistent Store** and **Qdrant**) with real-time Server-Sent Events (SSE) streaming answers and citation tracking.

---

## 🌟 Key Features

- **Multi-Provider LLM & Embeddings**:
  - **Google Gemini SDK**: Powered by `gemini-1.5-flash` and `text-embedding-004`.
  - **Ollama (Local)**: 100% offline and free using `llama3.2` and `nomic-embed-text`.
- **Dual Vector Search**:
  - **Zero-Setup Local Store**: Built-in JSON persistent vector store with exact cosine similarity (100% reliable, zero infrastructure required).
  - **Qdrant**: Enterprise vector database via Docker Compose (`docker-compose.yml`) and `@qdrant/js-client-rest`.
- **Asynchronous Job Queues & Worker Scaling**:
  - **BullMQ + Redis 7**: Offloads heavy PDF ingestion & embedding to background workers, avoiding HTTP request timeouts.
  - **Hardware-Aware Concurrency**: Throttles concurrent LLM inferences to protect Ollama/GPU from saturation.
  - **Redis Pub/Sub Token Relay**: Streams tokens from decoupled worker processes straight into client SSE connections.
  - **Bull-Board Dashboard**: Visual monitoring interface at `/admin/queues` showing active, completed, and failed jobs.
  - **Automatic Fallback**: If Redis is offline, seamlessly executes requests synchronously without crashing.
- **Document Ingestion Engine**:
  - Parses `.pdf`, `.md`, `.txt`, `.json`, and `.csv`.
  - Recursive character text chunking with configurable chunk size and sliding window overlap.
- **Interactive Single-Page Demo UI**:
  - Drag-and-drop document upload with chunking feedback.
  - Document library with delete & refresh actions.
  - Real-time provider switcher (toggle Gemini vs Ollama and Local vs Qdrant on the fly).
  - Streaming typewriter chat with expandable **"Sources & Citations"** drawer showing match confidence and text snippets.

---

## 🏗️ Architecture & Project Structure

```
├── public/                       # Built-in Interactive Web UI
│   ├── index.html                # Single-page interface
│   ├── styles.css                # Dark mode modern styling
│   └── app.js                    # SSE event stream consumer & DOM handlers
├── src/
│   ├── config/
│   │   ├── env.ts                # Zod-validated environment config
│   │   └── redis.ts              # Redis connection & health check factory
│   ├── queues/
│   │   ├── queue.constants.ts    # Queue names & pub/sub channel keys
│   │   ├── ingestion.queue.ts    # BullMQ Ingestion producer
│   │   └── chat.queue.ts         # BullMQ Chat producer
│   ├── workers/
│   │   ├── ingestion.worker.ts   # Document parsing, chunking, and embedding worker
│   │   ├── chat.worker.ts        # LLM inference worker with Redis Pub/Sub streaming
│   │   └── index.ts              # Standalone worker cluster process
│   ├── dashboard/
│   │   └── bull-board.ts         # Bull-Board monitoring router (/admin/queues)
│   ├── controllers/
│   │   ├── document.controller.ts# Upload, list, and delete handlers
│   │   ├── job.controller.ts     # GET /api/jobs/:id (job progress tracking)
│   │   └── query.controller.ts   # Search, SSE streaming chat, health status
│   ├── routes/
│   │   └── api.routes.ts         # Express route definitions
│   ├── services/
│   │   ├── ingestion/
│   │   │   ├── chunker.ts        # Recursive text chunking with overlap
│   │   │   └── extractor.ts      # Multi-format document parser (PDF, MD, TXT)
│   │   ├── providers/
│   │   │   ├── gemini.provider.ts# Google Gemini chat & embedding implementation
│   │   │   ├── ollama.provider.ts# Ollama local chat & embedding implementation
│   │   │   └── index.ts          # Provider factory and health checker
│   │   ├── vectorstore/
│   │   │   ├── qdrant.store.ts   # Qdrant client adapter
│   │   │   ├── local.store.ts    # Embedded persistent cosine similarity engine
│   │   │   └── index.ts          # Vector store registry
│   │   └── rag/
│   │       └── rag.service.ts    # End-to-end ingestion & retrieval pipeline
│   ├── types/
│   │   └── index.ts              # TypeScript domain types & interfaces
│   └── server.ts                 # Express server & static asset mount
├── sample-data/
│   └── narvex_handbook.md        # Ready-to-use sample document for demos
├── tests/
│   └── pipeline.test.ts          # Automated verification test suite
├── docker-compose.yml            # Qdrant vector database container configuration
├── .env.example
├── tsconfig.json
└── package.json
```

---

## 🚀 Quick Start Guide

### 1. Default Setup (100% Local & Free with Ollama)
By default, the application runs entirely offline using **Ollama** and the built-in **Local Persistent Vector Store** (zero external cloud keys required!).

1. Ensure [Ollama](https://ollama.com/) is running and pull the default models:
   ```bash
   ollama pull llama3.2
   ollama pull nomic-embed-text
   ```

2. Start the development server:
   ```bash
   npm run dev
   ```

3. Open **`http://localhost:3000`** in your browser!

---

### 2. Running Qdrant with Docker Compose (Optional)
If you wish to use **Qdrant** as your vector store:

1. Launch Qdrant in the background:
   ```bash
   npm run qdrant:up
   # or: docker-compose up -d
   ```
   *Dashboard available at: [http://localhost:6333/dashboard](http://localhost:6333/dashboard)*

2. In the Web UI, simply select **"Qdrant (Docker Compose)"** from the Vector Database dropdown (or set `DEFAULT_VECTOR_STORE=qdrant` in `.env`).

3. To stop Qdrant:
   ```bash
   npm run qdrant:down
   ```

---

### 3. Using Google Gemini (Optional)
Get a free API key from [Google AI Studio](https://aistudio.google.com/) and paste it into `.env`:
```env
GEMINI_API_KEY=your_gemini_api_key_here
```
You can switch to Gemini anytime directly from the UI header dropdown.

---

### 2. Run the Application

Development mode with live hot-reloading:
```bash
npm run dev
```

Production build & run:
```bash
npm run build
npm start
```

Open your browser and navigate to:
```
http://localhost:3000
```

---

## 🧪 Running the Automated Verification Tests

Verify the full pipeline (file parsing, recursive chunking, vector stores, health aggregation, similarity ranking):
```bash
npx tsx tests/pipeline.test.ts
```

---

## 📡 API Reference

### Document Management
- `POST /api/documents/upload`
  - Body: `multipart/form-data` with `file`, optional `llmProvider`, `vectorStore`.
  - Extracts text, chunks with overlap, embeds, and indexes into the selected vector database.
- `GET /api/documents?vectorStore=local`
  - Lists indexed documents, chunk counts, and total size.
- `DELETE /api/documents/:documentId?vectorStore=local`
  - Removes a document and all its chunks from the vector store.

### Search & Streaming Chat
- `POST /api/query/search`
  - Body: `{ "query": "What are the server specs?", "topK": 4, "vectorStore": "local" }`
  - Returns raw retrieved chunks and cosine similarity scores.
- `POST /api/query/chat` (Server-Sent Events)
  - Body: `{ "question": "Summarize the vacation policy", "llmProvider": "ollama", "vectorStore": "local" }`
  - Streams SSE events:
    - `event: init` — Request metadata.
    - `event: citations` — Matching source document chunks with confidence scores.
    - `event: delta` — Token-by-token typewriter text generation.
    - `event: done` — Completion signal.

### System Diagnostics
- `GET /api/status`
  - Returns connection and readiness health for Gemini, Ollama, and Qdrant.

---

## 💡 Demo Walkthrough (Presentation Script)

1. **Open Studio**: Open `http://localhost:3000`. Show the header indicating the active LLM provider and vector database.
2. **Ingest Knowledge**: Drag and drop `sample-data/narvex_handbook.md` into the dropzone. Notice how it instantly chunks and embeds the document.
3. **Ask a Query**: Click the suggested query *"Summarize the vacation policy"* or type *"What GPU clusters do we run?"*.
4. **Inspect Citations**: Expand the **"Sources Referenced"** accordion under the response to show the exact chunk, filename, and similarity match percentage (e.g. 94% match).
5. **Switch Providers**: Select **Ollama** or **Qdrant** from the dropdowns to demonstrate multi-provider interoperability without restarting the backend!
