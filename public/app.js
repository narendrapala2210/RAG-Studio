// State (Default: 100% Local with Ollama & Embedded Store)
let selectedLLM = 'ollama';
let selectedVectorStore = 'local';
let isStreaming = false;

// DOM Elements
const llmSelect = document.getElementById('llmSelect');
const vectorStoreSelect = document.getElementById('vectorStoreSelect');
const refreshStatusBtn = document.getElementById('refreshStatusBtn');
const llmStatusPill = document.getElementById('llmStatusPill');
const vectorStatusPill = document.getElementById('vectorStatusPill');
const queueStatusPill = document.getElementById('queueStatusPill');

const dropzone = document.getElementById('dropzone');
const fileInput = document.getElementById('fileInput');
const uploadFeedback = document.getElementById('uploadFeedback');
const uploadProgressBar = document.getElementById('uploadProgressBar');
const uploadFeedbackText = document.getElementById('uploadFeedbackText');

const documentList = document.getElementById('documentList');
const refreshDocsBtn = document.getElementById('refreshDocsBtn');

const chatHistory = document.getElementById('chatHistory');
const chatForm = document.getElementById('chatForm');
const queryInput = document.getElementById('queryInput');
const sendBtn = document.getElementById('sendBtn');

// Init
window.addEventListener('DOMContentLoaded', () => {
  setupEventListeners();
  checkHealth();
  loadDocuments();
});

function setupEventListeners() {
  // Provider Selectors
  llmSelect.addEventListener('change', (e) => {
    selectedLLM = e.target.value;
    checkHealth();
  });

  vectorStoreSelect.addEventListener('change', (e) => {
    selectedVectorStore = e.target.value;
    checkHealth();
    loadDocuments();
  });

  refreshStatusBtn.addEventListener('click', () => {
    checkHealth();
    loadDocuments();
  });

  refreshDocsBtn.addEventListener('click', () => {
    loadDocuments();
  });

  const userInput = document.getElementById('userInput');
  if (userInput) {
    userInput.addEventListener('change', () => {
      loadDocuments();
    });
  }

  // Dropzone
  dropzone.addEventListener('click', () => fileInput.click());
  fileInput.addEventListener('change', handleFileSelect);

  dropzone.addEventListener('dragover', (e) => {
    e.preventDefault();
    dropzone.classList.add('dragover');
  });

  dropzone.addEventListener('dragleave', () => {
    dropzone.classList.remove('dragover');
  });

  dropzone.addEventListener('drop', (e) => {
    e.preventDefault();
    dropzone.classList.remove('dragover');
    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      uploadFile(e.dataTransfer.files[0]);
    }
  });

  // Chat Form
  chatForm.addEventListener('submit', handleChatSubmit);
  queryInput.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleChatSubmit(e);
    }
  });

  // Suggestion chips
  document.querySelectorAll('.chip').forEach((chip) => {
    chip.addEventListener('click', () => {
      queryInput.value = chip.getAttribute('data-query');
      queryInput.focus();
    });
  });
}

// Check Health & Status
async function checkHealth() {
  try {
    const res = await fetch('/api/status');
    const data = await res.json();

    // Check LLM
    const activeLLMStatus = data.providers[selectedLLM];
    const isLLMReady = activeLLMStatus?.llm?.ok && activeLLMStatus?.embeddings?.ok;
    
    llmStatusPill.className = `status-item ${isLLMReady ? 'connected' : 'warning'}`;
    llmStatusPill.querySelector('.status-label').textContent = isLLMReady
      ? `${selectedLLM.toUpperCase()}: Ready (${activeLLMStatus.chatModel})`
      : `${selectedLLM.toUpperCase()}: ${activeLLMStatus?.embeddings?.message || 'Check .env'}`;

    // Check Vector Store
    const activeVectorStatus = data.vectorStores[selectedVectorStore];
    const isVectorReady = activeVectorStatus?.ok;
    vectorStatusPill.className = `status-item ${isVectorReady ? 'connected' : 'warning'}`;
    vectorStatusPill.querySelector('.status-label').textContent = isVectorReady
      ? `${selectedVectorStore.toUpperCase()}: Online`
      : `${selectedVectorStore.toUpperCase()}: ${activeVectorStatus?.message || 'Unavailable'}`;

    // Check Queue System
    const queueActive = data.queueSystem?.active;
    if (queueStatusPill) {
      queueStatusPill.className = `status-item ${queueActive ? 'connected' : 'warning'}`;
      queueStatusPill.querySelector('.status-label').textContent = queueActive
        ? 'QUEUE: BullMQ Active'
        : 'QUEUE: Direct fallback (Redis offline)';
    }
  } catch (err) {
    if (queueStatusPill) {
      queueStatusPill.className = 'status-item error';
      queueStatusPill.querySelector('.status-label').textContent = 'Backend Offline';
    }
    llmStatusPill.className = 'status-item error';
    llmStatusPill.querySelector('.status-label').textContent = 'Backend Offline';
    vectorStatusPill.className = 'status-item error';
    vectorStatusPill.querySelector('.status-label').textContent = 'Backend Offline';
  }
}

// File Upload
function getUserId() {
  const el = document.getElementById('userInput');
  return el ? el.value.trim() || 'default_user' : 'default_user';
}

function handleFileSelect(e) {
  if (e.target.files && e.target.files[0]) {
    uploadFile(e.target.files[0]);
  }
}

async function uploadFile(file) {
  const userId = getUserId();
  const formData = new FormData();
  formData.append('file', file);
  formData.append('llmProvider', selectedLLM);
  formData.append('vectorStore', selectedVectorStore);
  formData.append('userId', userId);

  uploadFeedback.classList.remove('hidden');
  if (uploadProgressBar) uploadProgressBar.style.width = '5%';
  uploadFeedbackText.textContent = `Uploading "${file.name}" for [${userId}]...`;

  try {
    const res = await fetch('/api/documents/upload', {
      method: 'POST',
      headers: {
        'x-user-id': userId,
      },
      body: formData,
    });
    const result = await res.json();

    if (result.success) {
      if (result.queued) {
        // Asynchronous BullMQ worker path
        uploadFeedbackText.textContent = `Job queued (${result.jobId}). Processing in background...`;
        if (uploadProgressBar) uploadProgressBar.style.width = '15%';
        pollJobProgress(result.jobId, file.name);
      } else {
        // Direct synchronous fallback
        if (uploadProgressBar) uploadProgressBar.style.width = '100%';
        uploadFeedbackText.textContent = `Indexed ${result.data.chunksCount} chunks in ${result.data.processingTimeMs}ms!`;
        setTimeout(() => {
          uploadFeedback.classList.add('hidden');
          if (uploadProgressBar) uploadProgressBar.style.width = '0%';
        }, 3000);
        loadDocuments();
      }
    } else {
      alert(`Upload failed: ${result.error}`);
      uploadFeedback.classList.add('hidden');
    }
  } catch (err) {
    alert(`Upload error: ${err.message}`);
    uploadFeedback.classList.add('hidden');
  } finally {
    fileInput.value = '';
  }
}

function pollJobProgress(jobId, filename) {
  const pollInterval = setInterval(async () => {
    try {
      const res = await fetch(`/api/jobs/${jobId}`);
      const data = await res.json();

      if (!data.success) {
        clearInterval(pollInterval);
        uploadFeedbackText.textContent = `Processing error: ${data.error}`;
        return;
      }

      const progress = data.progress || {};
      const percent = progress.percent || (data.state === 'completed' ? 100 : 25);
      if (uploadProgressBar) uploadProgressBar.style.width = `${percent}%`;

      if (progress.message) {
        uploadFeedbackText.textContent = progress.message;
      }

      if (data.state === 'completed') {
        clearInterval(pollInterval);
        if (uploadProgressBar) uploadProgressBar.style.width = '100%';
        const result = data.result || progress.result || {};
        uploadFeedbackText.textContent = `Indexed ${result.chunksCount || 'all'} chunks in ${result.processingTimeMs || 0}ms!`;
        setTimeout(() => {
          uploadFeedback.classList.add('hidden');
          if (uploadProgressBar) uploadProgressBar.style.width = '0%';
        }, 3500);
        loadDocuments();
      } else if (data.state === 'failed') {
        clearInterval(pollInterval);
        uploadFeedbackText.textContent = `Job failed: ${data.failedReason || 'Unknown error'}`;
      }
    } catch (err) {
      clearInterval(pollInterval);
      uploadFeedbackText.textContent = `Polling error: ${err.message}`;
    }
  }, 600);
}

// Load Document List
async function loadDocuments() {
  const userId = getUserId();
  try {
    const res = await fetch(`/api/documents?vectorStore=${selectedVectorStore}&userId=${encodeURIComponent(userId)}`, {
      headers: { 'x-user-id': userId },
    });
    const data = await res.json();

    if (data.success && data.documents.length > 0) {
      documentList.innerHTML = data.documents
        .map(
          (doc) => `
        <div class="doc-item" data-id="${doc.documentId}">
          <div class="doc-info">
            <div class="doc-name" title="${doc.filename}">${doc.filename}</div>
            <div class="doc-meta">${doc.chunkCount} chunks • ${(doc.totalChars / 1024).toFixed(1)} KB • [${doc.userId || userId}]</div>
          </div>
          <button class="delete-btn" onclick="deleteDocument('${doc.documentId}')" title="Delete Document">🗑️</button>
        </div>
      `
        )
        .join('');
    } else {
      documentList.innerHTML = `<div class="empty-state">No documents indexed for [${userId}] in ${selectedVectorStore} yet.</div>`;
    }
  } catch (err) {
    documentList.innerHTML = `<div class="empty-state">Failed to load documents.</div>`;
  }
}

// Delete Document
window.deleteDocument = async function (documentId) {
  if (!confirm('Are you sure you want to delete this document from the vector store?')) return;
  const userId = getUserId();
  try {
    const res = await fetch(`/api/documents/${documentId}?vectorStore=${selectedVectorStore}&userId=${encodeURIComponent(userId)}`, {
      method: 'DELETE',
      headers: { 'x-user-id': userId },
    });
    const data = await res.json();
    if (data.success) {
      loadDocuments();
    }
  } catch (err) {
    alert(`Error deleting document: ${err.message}`);
  }
};

// Handle Chat Streaming
async function handleChatSubmit(e) {
  e.preventDefault();
  const question = queryInput.value.trim();
  if (!question || isStreaming) return;

  const userId = getUserId();

  // Add user message
  appendMessage('user', question);
  queryInput.value = '';
  isStreaming = true;
  sendBtn.disabled = true;

  // Create assistant message container
  const assistantMsgEl = appendMessage('assistant', '');
  const contentEl = assistantMsgEl.querySelector('.message-content');
  
  // 1. Text container for the LLM answer
  const textContainer = document.createElement('div');
  textContainer.className = 'answer-text';
  contentEl.appendChild(textContainer);

  // 2. Animated thinking indicator
  const thinkingIndicator = document.createElement('div');
  thinkingIndicator.className = 'thinking-indicator';
  thinkingIndicator.innerHTML = `
    <div class="thinking-dots">
      <span class="thinking-dot"></span>
      <span class="thinking-dot"></span>
      <span class="thinking-dot"></span>
    </div>
    <span class="thinking-text">Reviewing knowledge base & generating answer...</span>
  `;
  contentEl.appendChild(thinkingIndicator);

  let citationsRendered = false;
  let accumulatedText = '';

  try {
    const response = await fetch('/api/query/chat', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-user-id': userId,
      },
      body: JSON.stringify({
        question,
        llmProvider: selectedLLM,
        vectorStore: selectedVectorStore,
        topK: 4,
        userId,
      }),
    });

    if (!response.ok) {
      const err = await response.json();
      throw new Error(err.error || 'Server error');
    }

    const reader = response.body.getReader();
    const decoder = new TextDecoder();
    let buffer = '';

    while (true) {
      const { done, value } = await reader.read();
      if (done) break;

      buffer += decoder.decode(value, { stream: true });
      const lines = buffer.split('\n\n');
      buffer = lines.pop() || '';

      for (const block of lines) {
        if (!block.trim()) continue;
        const eventMatch = block.match(/event:\s*([^\n]+)/);
        const dataMatch = block.match(/data:\s*(.+)/s);

        if (eventMatch && dataMatch) {
          const eventType = eventMatch[1].trim();
          const eventData = JSON.parse(dataMatch[1].trim());

          if (eventType === 'citations') {
            if (!citationsRendered && eventData.citations && eventData.citations.length > 0) {
              renderCitations(contentEl, eventData.citations);
              citationsRendered = true;
            }
          } else if (eventType === 'cache_hit') {
            const cacheBadge = document.createElement('div');
            cacheBadge.className = 'cache-badge';
            cacheBadge.innerHTML = `⚡ Redis Cache Hit (${eventData.latencyMs || '<5'}ms)`;
            contentEl.insertBefore(cacheBadge, textContainer);
          } else if (eventType === 'delta') {
            if (thinkingIndicator.parentNode) {
              thinkingIndicator.remove();
            }
            accumulatedText += eventData.token;
            textContainer.innerHTML = formatMarkdown(accumulatedText);
            chatHistory.scrollTop = chatHistory.scrollHeight;
          } else if (eventType === 'done') {
            if (thinkingIndicator.parentNode) {
              thinkingIndicator.remove();
            }
          } else if (eventType === 'error') {
            if (thinkingIndicator.parentNode) {
              thinkingIndicator.remove();
            }
            textContainer.innerHTML += `<p style="color: #ef4444;">[Error: ${eventData.message}]</p>`;
          }
        }
      }
    }

    if (thinkingIndicator.parentNode) {
      thinkingIndicator.remove();
    }

    if (!accumulatedText.trim()) {
      textContainer.innerHTML = `<div class="warning-callout">⚠️ No generated text received from <strong>${selectedLLM.toUpperCase()}</strong>. If using Ollama, verify that Ollama is running and has 'llama3.2' installed, or try selecting Google Gemini above.</div>`;
    }
  } catch (err) {
    if (thinkingIndicator.parentNode) {
      thinkingIndicator.remove();
    }
    textContainer.innerHTML = `<p style="color: #ef4444;">Error: ${err.message}</p>`;
  } finally {
    isStreaming = false;
    sendBtn.disabled = false;
  }
}

function appendMessage(role, text) {
  const msgEl = document.createElement('div');
  msgEl.className = `message ${role}-message`;
  msgEl.innerHTML = `
    <div class="message-avatar">${role === 'user' ? '👤' : '🤖'}</div>
    <div class="message-content">${text ? formatMarkdown(text) : ''}</div>
  `;
  chatHistory.appendChild(msgEl);
  chatHistory.scrollTop = chatHistory.scrollHeight;
  return msgEl;
}

function renderCitations(container, citations) {
  if (!citations || citations.length === 0) return null;

  const box = document.createElement('div');
  box.className = 'citations-box';
  box.innerHTML = `
    <div class="citations-header" title="Click to expand/collapse source references">
      <span>📚 Sources Referenced (${citations.length})</span>
      <span class="chevron">▶</span>
    </div>
    <div class="citations-list hidden">
      ${citations
        .map(
          (c) => `
        <div class="citation-card">
          <div class="citation-meta">
            <span class="citation-source">${c.filename} (Chunk #${c.chunkIndex})</span>
            <span class="citation-score">${Math.round(c.score * 100)}% match</span>
          </div>
          <div class="citation-snippet">"${c.snippet}"</div>
        </div>
      `
        )
        .join('')}
    </div>
  `;

  // Toggle citations accordion
  const header = box.querySelector('.citations-header');
  const list = box.querySelector('.citations-list');
  const chevron = box.querySelector('.chevron');
  header.addEventListener('click', () => {
    list.classList.toggle('hidden');
    chevron.textContent = list.classList.contains('hidden') ? '▶' : '▼';
  });

  container.appendChild(box);
  return box;
}

function formatMarkdown(text) {
  let html = text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');

  // Bold
  html = html.replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>');
  // Italic
  html = html.replace(/\*(.*?)\*/g, '<em>$1</em>');
  // Inline code
  html = html.replace(/`([^`]+)`/g, '<code>$1</code>');
  // Code blocks
  html = html.replace(/```([a-z]*)\n([\s\S]*?)```/g, '<pre><code>$2</code></pre>');
  // Line breaks
  html = html.replace(/\n/g, '<br>');

  return html;
}
