// State (Default: 100% Local with Ollama & Embedded Store)
let selectedLLM = 'ollama';
let selectedVectorStore = 'local';
let isStreaming = false;
let authToken = localStorage.getItem('rag_auth_token') || null;
let currentUser = null;
let activeConversationId = null;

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

// Sessions DOM Elements
const tabDocs = document.getElementById('tabDocs');
const tabSessions = document.getElementById('tabSessions');
const docsView = document.getElementById('docsView');
const sessionsView = document.getElementById('sessionsView');
const conversationList = document.getElementById('conversationList');
const newChatBtn = document.getElementById('newChatBtn');
const newChatHeaderBtn = document.getElementById('newChatHeaderBtn');
const currentChatTitle = document.getElementById('currentChatTitle');
const currentChatBadge = document.getElementById('currentChatBadge');

// Auth DOM Elements
const openAuthModalBtn = document.getElementById('openAuthModalBtn');
const userProfilePill = document.getElementById('userProfilePill');
const headerUserName = document.getElementById('headerUserName');
const logoutBtn = document.getElementById('logoutBtn');

const authModal = document.getElementById('authModal');
const closeAuthModalBtn = document.getElementById('closeAuthModalBtn');
const tabSignIn = document.getElementById('tabSignIn');
const tabRegister = document.getElementById('tabRegister');
const modalTitle = document.getElementById('modalTitle');
const authForm = document.getElementById('authForm');
const authErrorAlert = document.getElementById('authErrorAlert');
const groupDisplayName = document.getElementById('groupDisplayName');
const groupEmail = document.getElementById('groupEmail');
const inputDisplayName = document.getElementById('inputDisplayName');
const inputEmail = document.getElementById('inputEmail');
const inputUsername = document.getElementById('inputUsername');
const inputPassword = document.getElementById('inputPassword');
const submitAuthBtn = document.getElementById('submitAuthBtn');

let authMode = 'login'; // 'login' | 'register'

// Init
window.addEventListener('DOMContentLoaded', async () => {
  setupEventListeners();
  setupAuthEventListeners();
  setupSessionEventListeners();
  await initAuth();
  checkHealth();
  loadDocuments();
  loadConversations();
});

function getUserId() {
  if (currentUser && currentUser.id) return currentUser.id;
  return 'default_user';
}

function getAuthHeaders(extra = {}) {
  const headers = { ...extra };
  if (authToken) {
    headers['Authorization'] = `Bearer ${authToken}`;
  }
  const uid = getUserId();
  if (uid) {
    headers['x-user-id'] = uid;
  }
  return headers;
}

// Check & Restore Authentication Session
async function initAuth() {
  if (!authToken) {
    updateAuthUI(null);
    return;
  }

  try {
    const res = await fetch('/api/auth/me', {
      headers: { Authorization: `Bearer ${authToken}` },
    });
    const data = await res.json();
    if (data.success && data.user) {
      currentUser = data.user;
      updateAuthUI(currentUser);
    } else {
      // Token invalid or expired
      localStorage.removeItem('rag_auth_token');
      authToken = null;
      currentUser = null;
      updateAuthUI(null);
    }
  } catch (err) {
    console.warn('[Auth] Session check error:', err);
    updateAuthUI(null);
  }
}

function updateAuthUI(user) {
  if (user) {
    if (openAuthModalBtn) openAuthModalBtn.classList.add('hidden');
    if (userProfilePill) userProfilePill.classList.remove('hidden');
    if (headerUserName) headerUserName.textContent = user.displayName || user.username;
  } else {
    if (openAuthModalBtn) openAuthModalBtn.classList.remove('hidden');
    if (userProfilePill) userProfilePill.classList.add('hidden');
    if (headerUserName) headerUserName.textContent = 'Guest';
  }
}

function setupAuthEventListeners() {
  if (openAuthModalBtn) {
    openAuthModalBtn.addEventListener('click', () => {
      setAuthMode('login');
      authModal.classList.remove('hidden');
    });
  }

  if (closeAuthModalBtn) {
    closeAuthModalBtn.addEventListener('click', () => {
      authModal.classList.add('hidden');
      authErrorAlert.classList.add('hidden');
    });
  }

  if (authModal) {
    authModal.addEventListener('click', (e) => {
      if (e.target === authModal) {
        authModal.classList.add('hidden');
        authErrorAlert.classList.add('hidden');
      }
    });
  }

  if (tabSignIn) {
    tabSignIn.addEventListener('click', () => setAuthMode('login'));
  }

  if (tabRegister) {
    tabRegister.addEventListener('click', () => setAuthMode('register'));
  }

  if (logoutBtn) {
    logoutBtn.addEventListener('click', async () => {
      try {
        await fetch('/api/auth/logout', { method: 'POST' });
      } catch {}
      localStorage.removeItem('rag_auth_token');
      authToken = null;
      currentUser = null;
      updateAuthUI(null);
      startNewChat();
      loadDocuments();
      loadConversations();
    });
  }

  if (authForm) {
    authForm.addEventListener('submit', handleAuthSubmit);
  }
}

function setAuthMode(mode) {
  authMode = mode;
  authErrorAlert.classList.add('hidden');
  authErrorAlert.textContent = '';

  if (mode === 'login') {
    tabSignIn.classList.add('active');
    tabRegister.classList.remove('active');
    modalTitle.textContent = 'Sign In to RAG Studio';
    submitAuthBtn.textContent = 'Sign In';
    groupDisplayName.classList.add('hidden');
    groupEmail.classList.add('hidden');
    inputEmail.removeAttribute('required');
  } else {
    tabSignIn.classList.remove('active');
    tabRegister.classList.add('active');
    modalTitle.textContent = 'Create an Account';
    submitAuthBtn.textContent = 'Create Account';
    groupDisplayName.classList.remove('hidden');
    groupEmail.classList.remove('hidden');
    inputEmail.setAttribute('required', 'true');
  }
}

async function handleAuthSubmit(e) {
  e.preventDefault();
  authErrorAlert.classList.add('hidden');
  submitAuthBtn.disabled = true;

  try {
    const username = inputUsername.value.trim();
    const password = inputPassword.value;

    let url = '/api/auth/login';
    let payload = {};

    if (authMode === 'login') {
      payload = { identifier: username, password };
    } else {
      url = '/api/auth/register';
      payload = {
        username,
        email: inputEmail.value.trim(),
        displayName: inputDisplayName.value.trim() || username,
        password,
      };
    }

    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });

    const data = await res.json();

    if (!res.ok || !data.success) {
      throw new Error(data.error || 'Authentication failed');
    }

    // Save token and user
    authToken = data.token;
    currentUser = data.user;
    localStorage.setItem('rag_auth_token', authToken);

    updateAuthUI(currentUser);
    authModal.classList.add('hidden');
    inputPassword.value = '';

    // Reload documents and sessions for this authenticated user
    loadDocuments();
    loadConversations();
    startNewChat();
  } catch (err) {
    authErrorAlert.textContent = err.message;
    authErrorAlert.classList.remove('hidden');
  } finally {
    submitAuthBtn.disabled = false;
  }
}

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
    const providerKey = selectedLLM.split(':')[0];
    const activeLLMStatus = data.providers[providerKey] || data.providers[selectedLLM];
    const isLLMReady = activeLLMStatus?.llm?.ok && activeLLMStatus?.embeddings?.ok;
    
    llmStatusPill.className = `status-item ${isLLMReady ? 'connected' : 'warning'}`;
    llmStatusPill.querySelector('.status-label').textContent = isLLMReady
      ? `${selectedLLM.toUpperCase()}: Ready (${activeLLMStatus.chatModel})`
      : `${selectedLLM.toUpperCase()}: ${activeLLMStatus?.embeddings?.message || activeLLMStatus?.llm?.message || 'Check .env'}`;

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
function handleFileSelect(e) {
  if (e.target.files && e.target.files[0]) {
    uploadFile(e.target.files[0]);
  }
}

async function uploadFile(file) {
  const userId = getUserId();
  const userNameDisplay = currentUser ? (currentUser.displayName || currentUser.username) : userId;

  const formData = new FormData();
  formData.append('file', file);
  formData.append('llmProvider', selectedLLM);
  formData.append('vectorStore', selectedVectorStore);
  formData.append('userId', userId);

  uploadFeedback.classList.remove('hidden');
  if (uploadProgressBar) uploadProgressBar.style.width = '5%';
  uploadFeedbackText.textContent = `Uploading "${file.name}" for [${userNameDisplay}]...`;

  try {
    const res = await fetch('/api/documents/upload', {
      method: 'POST',
      headers: getAuthHeaders(),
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
      const res = await fetch(`/api/jobs/${jobId}`, {
        headers: getAuthHeaders(),
      });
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
  const userNameDisplay = currentUser ? (currentUser.displayName || currentUser.username) : userId;

  try {
    const res = await fetch(`/api/documents?vectorStore=${selectedVectorStore}&userId=${encodeURIComponent(userId)}`, {
      headers: getAuthHeaders(),
    });
    const data = await res.json();

    if (data.success && data.documents.length > 0) {
      documentList.innerHTML = data.documents
        .map(
          (doc) => `
        <div class="doc-item" data-id="${doc.documentId}">
          <div class="doc-info">
            <div class="doc-name" title="${doc.filename}">${doc.filename}</div>
            <div class="doc-meta">${doc.chunkCount} chunks • ${(doc.totalChars / 1024).toFixed(1)} KB</div>
          </div>
          <button class="delete-btn" onclick="deleteDocument('${doc.documentId}')" title="Delete Document">🗑️</button>
        </div>
      `
        )
        .join('');
    } else {
      documentList.innerHTML = `<div class="empty-state">No documents indexed for <strong>${userNameDisplay}</strong> in ${selectedVectorStore} yet.</div>`;
    }
  } catch (err) {
    documentList.innerHTML = `<div class="empty-state">Failed to load documents.</div>`;
  }
}

// Delete Document
window.deleteDocument = async function (documentId) {
  if (!confirm('Are you sure you want to delete this document from your vector store?')) return;
  const userId = getUserId();
  try {
    const res = await fetch(`/api/documents/${documentId}?vectorStore=${selectedVectorStore}&userId=${encodeURIComponent(userId)}`, {
      method: 'DELETE',
      headers: getAuthHeaders(),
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
      headers: getAuthHeaders({
        'Content-Type': 'application/json',
      }),
      body: JSON.stringify({
        question,
        llmProvider: selectedLLM,
        vectorStore: selectedVectorStore,
        topK: 4,
        userId,
        conversationId: activeConversationId || undefined,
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

          if (eventType === 'init') {
            if (eventData.conversationId && !activeConversationId) {
              activeConversationId = eventData.conversationId;
              if (currentChatBadge) {
                currentChatBadge.textContent = 'Session: ' + activeConversationId.slice(0, 10);
              }
              loadConversations();
            }
          } else if (eventType === 'citations') {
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
            if (eventData.conversationId && !activeConversationId) {
              activeConversationId = eventData.conversationId;
            }
            loadConversations();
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

function escapeHtml(text) {
  if (!text) return '';
  return String(text)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

// Conversation Sessions Management
function setupSessionEventListeners() {
  if (tabDocs) {
    tabDocs.addEventListener('click', () => {
      tabDocs.classList.add('active');
      tabSessions.classList.remove('active');
      docsView.classList.remove('hidden');
      sessionsView.classList.add('hidden');
    });
  }

  if (tabSessions) {
    tabSessions.addEventListener('click', () => {
      tabSessions.classList.add('active');
      tabDocs.classList.remove('active');
      sessionsView.classList.remove('hidden');
      docsView.classList.add('hidden');
      loadConversations();
    });
  }

  if (newChatBtn) {
    newChatBtn.addEventListener('click', startNewChat);
  }

  if (newChatHeaderBtn) {
    newChatHeaderBtn.addEventListener('click', startNewChat);
  }
}

async function loadConversations() {
  if (!conversationList) return;
  try {
    const res = await fetch('/api/conversations', {
      headers: getAuthHeaders(),
    });
    if (!res.ok) return;
    const data = await res.json();
    if (data.success && Array.isArray(data.conversations)) {
      renderConversations(data.conversations);
    }
  } catch (err) {
    console.warn('[Sessions] Failed to load conversations:', err);
  }
}

function renderConversations(conversations) {
  if (!conversationList) return;
  if (conversations.length === 0) {
    conversationList.innerHTML = `<div class="empty-state">No saved conversations yet. Start chatting to create one!</div>`;
    return;
  }

  conversationList.innerHTML = '';
  conversations.forEach((conv) => {
    const item = document.createElement('div');
    item.className = 'conversation-item' + (conv.conversationId === activeConversationId ? ' active' : '');
    item.dataset.id = conv.conversationId;

    const formattedDate = new Date(conv.updatedAt || conv.createdAt).toLocaleDateString(undefined, {
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });

    item.innerHTML = `
      <div class="conversation-info">
        <div class="conversation-title" title="${escapeHtml(conv.title)}">💬 ${escapeHtml(conv.title)}</div>
        <div class="conversation-meta">
          <span>${conv.llmProvider || 'gemini'}</span>
          <span>•</span>
          <span>${formattedDate}</span>
        </div>
      </div>
      <button class="delete-conv-btn" title="Delete conversation">&times;</button>
    `;

    // Click to select
    item.addEventListener('click', (e) => {
      if (e.target.closest('.delete-conv-btn')) return;
      selectConversation(conv.conversationId);
    });

    // Delete button
    const delBtn = item.querySelector('.delete-conv-btn');
    delBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      deleteConversation(conv.conversationId);
    });

    conversationList.appendChild(item);
  });
}

async function selectConversation(conversationId) {
  if (isStreaming) return;
  activeConversationId = conversationId;

  // Update active styling
  document.querySelectorAll('.conversation-item').forEach((el) => {
    if (el.dataset.id === conversationId) {
      el.classList.add('active');
    } else {
      el.classList.remove('active');
    }
  });

  try {
    const res = await fetch(`/api/conversations/${conversationId}`, {
      headers: getAuthHeaders(),
    });
    if (!res.ok) throw new Error('Failed to fetch conversation');
    const data = await res.json();
    if (data.success && data.conversation) {
      const conv = data.conversation;
      if (currentChatTitle) currentChatTitle.textContent = '💬 ' + conv.title;
      if (currentChatBadge) currentChatBadge.textContent = 'Session: ' + conv.conversationId.slice(0, 10);

      // Re-populate chat history
      chatHistory.innerHTML = '';
      if (Array.isArray(data.messages) && data.messages.length > 0) {
        data.messages.forEach((msg) => {
          if (msg.role === 'user') {
            appendMessage('user', msg.content);
          } else if (msg.role === 'assistant') {
            const assistantEl = appendMessage('assistant', '');
            const contentEl = assistantEl.querySelector('.message-content');
            if (msg.citations && msg.citations.length > 0) {
              renderCitations(contentEl, msg.citations);
            }
            const textContainer = document.createElement('div');
            textContainer.className = 'answer-text';
            textContainer.innerHTML = formatMarkdown(msg.content);
            contentEl.appendChild(textContainer);
          }
        });
        chatHistory.scrollTop = chatHistory.scrollHeight;
      }
    }
  } catch (err) {
    console.error('[Sessions] Error selecting conversation:', err);
  }
}

function startNewChat() {
  if (isStreaming) return;
  activeConversationId = null;

  if (currentChatTitle) currentChatTitle.textContent = '💬 General Chat';
  if (currentChatBadge) currentChatBadge.textContent = 'Active Session';

  document.querySelectorAll('.conversation-item').forEach((el) => el.classList.remove('active'));

  chatHistory.innerHTML = `
    <div class="message assistant-message">
      <div class="message-avatar">🤖</div>
      <div class="message-content">
        <p>Hello! Welcome to the <strong>RAG Studio</strong>.</p>
        <p>1. Upload a document using the left panel (or pick an existing indexed document).<br>
          2. Ask any question in natural language.<br>
          3. Watch real-time streaming answers with exact source citations and similarity scores!</p>
      </div>
    </div>
  `;
}

async function deleteConversation(conversationId) {
  if (!confirm('Are you sure you want to delete this conversation session?')) return;
  try {
    const res = await fetch(`/api/conversations/${conversationId}`, {
      method: 'DELETE',
      headers: getAuthHeaders(),
    });
    if (res.ok) {
      if (activeConversationId === conversationId) {
        startNewChat();
      }
      await loadConversations();
    }
  } catch (err) {
    console.error('[Sessions] Error deleting conversation:', err);
  }
}
