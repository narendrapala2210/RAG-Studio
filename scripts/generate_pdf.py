import os
import sys
from reportlab.lib.pagesizes import letter
from reportlab.lib import colors
from reportlab.lib.units import inch
from reportlab.lib.styles import getSampleStyleSheet, ParagraphStyle
from reportlab.platypus import (
    SimpleDocTemplate, Paragraph, Spacer, Table, TableStyle, PageBreak, KeepTogether, Preformatted, Image as RLImage
)
from reportlab.pdfgen import canvas

class NumberedCanvas(canvas.Canvas):
    """
    Two-pass canvas to dynamically compute and render total page count
    along with running headers and footers.
    """
    def __init__(self, *args, **kwargs):
        super().__init__(*args, **kwargs)
        self._saved_page_states = []

    def showPage(self):
        self._saved_page_states.append(dict(self.__dict__))
        self._startPage()

    def save(self):
        num_pages = len(self._saved_page_states)
        for state in self._saved_page_states:
            self.__dict__.update(state)
            self.draw_header_footer(num_pages)
            super().showPage()
        super().save()

    def draw_header_footer(self, page_count):
        self.saveState()
        # Suppress header and footer on cover page (page 1)
        if self._pageNumber > 1:
            # Header
            self.setFont("Helvetica-Bold", 8)
            self.setFillColor(colors.HexColor("#1e293b"))
            self.drawString(54, letter[1] - 36, "MULTI-PROVIDER ENTERPRISE RAG PLATFORM")
            self.setFont("Helvetica", 8)
            self.setFillColor(colors.HexColor("#64748b"))
            self.drawRightString(letter[0] - 54, letter[1] - 36, "User Manual  |  Author: Narendra")
            
            # Header line
            self.setStrokeColor(colors.HexColor("#cbd5e1"))
            self.setLineWidth(0.75)
            self.line(54, letter[1] - 42, letter[0] - 54, letter[1] - 42)

            # Footer line
            self.line(54, 46, letter[0] - 54, 46)

            # Footer
            self.setFont("Helvetica", 8)
            self.setFillColor(colors.HexColor("#64748b"))
            self.drawString(54, 32, "Enterprise RAG Studio © 2026  •  Confidential & Enterprise Ready")
            page_str = f"Page {self._pageNumber} of {page_count}"
            self.drawRightString(letter[0] - 54, 32, page_str)

        self.restoreState()


def create_user_manual_pdf(output_filename="USER_MANUAL.pdf"):
    doc = SimpleDocTemplate(
        output_filename,
        pagesize=letter,
        leftMargin=54,
        rightMargin=54,
        topMargin=54,
        bottomMargin=54
    )

    styles = getSampleStyleSheet()

    # Custom palette
    primary_color = colors.HexColor("#0f172a")     # Deep slate / navy
    secondary_color = colors.HexColor("#0284c7")   # Deep cyan / blue
    accent_color = colors.HexColor("#0f766e")      # Deep teal
    text_dark = colors.HexColor("#1e293b")         # Charcoal body
    code_bg = colors.HexColor("#f8fafc")           # Light grayish blue
    callout_bg = colors.HexColor("#f0fdfa")        # Soft teal callout
    callout_border = colors.HexColor("#0d9488")

    # Typography Styles
    title_style = ParagraphStyle(
        'CoverTitle',
        parent=styles['Normal'],
        fontName='Helvetica-Bold',
        fontSize=28,
        leading=34,
        textColor=primary_color,
        alignment=0,
        spaceAfter=10
    )

    subtitle_style = ParagraphStyle(
        'CoverSubtitle',
        parent=styles['Normal'],
        fontName='Helvetica',
        fontSize=15,
        leading=20,
        textColor=secondary_color,
        spaceAfter=24
    )

    meta_label = ParagraphStyle(
        'MetaLabel',
        parent=styles['Normal'],
        fontName='Helvetica-Bold',
        fontSize=10,
        leading=14,
        textColor=primary_color
    )

    meta_val = ParagraphStyle(
        'MetaVal',
        parent=styles['Normal'],
        fontName='Helvetica',
        fontSize=10,
        leading=14,
        textColor=text_dark
    )

    h1_style = ParagraphStyle(
        'Heading1_Custom',
        parent=styles['Heading1'],
        fontName='Helvetica-Bold',
        fontSize=15,
        leading=19,
        textColor=primary_color,
        spaceBefore=16,
        spaceAfter=8,
        keepWithNext=True
    )

    h2_style = ParagraphStyle(
        'Heading2_Custom',
        parent=styles['Heading2'],
        fontName='Helvetica-Bold',
        fontSize=12,
        leading=16,
        textColor=secondary_color,
        spaceBefore=10,
        spaceAfter=6,
        keepWithNext=True
    )

    body_style = ParagraphStyle(
        'Body_Custom',
        parent=styles['Normal'],
        fontName='Helvetica',
        fontSize=9.5,
        leading=14,
        textColor=text_dark,
        spaceAfter=6
    )

    bullet_style = ParagraphStyle(
        'Bullet_Custom',
        parent=styles['Normal'],
        fontName='Helvetica',
        fontSize=9.5,
        leading=13.5,
        textColor=text_dark,
        leftIndent=15,
        spaceAfter=4
    )

    code_style = ParagraphStyle(
        'Code_Custom',
        parent=styles['Normal'],
        fontName='Courier',
        fontSize=8.5,
        leading=11.5,
        textColor=colors.HexColor("#0f172a"),
        spaceAfter=0
    )

    callout_style = ParagraphStyle(
        'Callout_Text',
        parent=styles['Normal'],
        fontName='Helvetica-Oblique',
        fontSize=9,
        leading=13,
        textColor=colors.HexColor("#134e4a")
    )

    caption_style = ParagraphStyle(
        'Caption_Style',
        parent=styles['Normal'],
        fontName='Helvetica-Bold',
        fontSize=9,
        leading=12,
        textColor=colors.HexColor("#0284c7"),
        alignment=1,
        spaceBefore=6,
        spaceAfter=12
    )

    table_header_style = ParagraphStyle(
        'TableHeader',
        parent=styles['Normal'],
        fontName='Helvetica-Bold',
        fontSize=8.5,
        leading=11,
        textColor=colors.white
    )

    table_cell_style = ParagraphStyle(
        'TableCell',
        parent=styles['Normal'],
        fontName='Helvetica',
        fontSize=8,
        leading=11,
        textColor=text_dark
    )

    table_code_style = ParagraphStyle(
        'TableCode',
        parent=styles['Normal'],
        fontName='Courier-Bold',
        fontSize=8,
        leading=10,
        textColor=colors.HexColor("#0369a1")
    )

    story = []

    # ==================== COVER PAGE ====================
    story.append(Spacer(1, 40))
    story.append(Paragraph("ENTERPRISE PRODUCTION SYSTEMS", ParagraphStyle('SubHeader', fontName='Helvetica-Bold', fontSize=11, textColor=accent_color, spaceAfter=8)))
    story.append(Paragraph("Multi-Provider Enterprise RAG Platform", title_style))
    story.append(Paragraph("Comprehensive User Manual & Visual Operations Guide", subtitle_style))
    story.append(Spacer(1, 15))

    # Metadata Card
    meta_data = [
        [Paragraph("Author:", meta_label), Paragraph("<b>Narendra</b>", meta_val)],
        [Paragraph("System Role:", meta_label), Paragraph("Enterprise RAG Core Engineering & Architecture", meta_val)],
        [Paragraph("Platform:", meta_label), Paragraph("Node.js 20+ • Express 5 • TypeScript (Clean Architecture)", meta_val)],
        [Paragraph("Storage & Vectors:", meta_label), Paragraph("MongoDB 7.0 (Mongoose) • Qdrant Vector Engine", meta_val)],
        [Paragraph("Queues & Caching:", meta_label), Paragraph("BullMQ • Redis 7 • Bull-Board Dashboard", meta_val)],
        [Paragraph("Version:", meta_label), Paragraph("1.0.0 (Production Hardened)", meta_val)],
        [Paragraph("Date:", meta_label), Paragraph("November 2026", meta_val)],
    ]
    meta_table = Table(meta_data, colWidths=[120, 360])
    meta_table.setStyle(TableStyle([
        ('BACKGROUND', (0, 0), (-1, -1), colors.HexColor("#f8fafc")),
        ('BOX', (0, 0), (-1, -1), 1, colors.HexColor("#cbd5e1")),
        ('VALIGN', (0, 0), (-1, -1), 'MIDDLE'),
        ('TOPPADDING', (0, 0), (-1, -1), 6),
        ('BOTTOMPADDING', (0, 0), (-1, -1), 6),
        ('LEFTPADDING', (0, 0), (-1, -1), 12),
        ('RIGHTPADDING', (0, 0), (-1, -1), 12),
        ('LINEBELOW', (0, 0), (-1, -2), 0.5, colors.HexColor("#e2e8f0")),
    ]))
    story.append(meta_table)

    story.append(Spacer(1, 40))
    # Abstract callout
    abstract_text = (
        "<b>Executive Document Notice:</b> This technical user manual details the operation, architecture, "
        "and runtime management of the Multi-Provider Enterprise RAG Platform. It includes high-resolution "
        "visual UI screenshots of all platform components: the Main Studio Dashboard, User Authentication & "
        "Data Isolation Modal, Asynchronous Ingestion & Document Library, Streaming Chat & Citations Drawer, "
        "Bull-Board Queue Monitoring Dashboard, and System Health Probes."
    )
    callout_data = [[Paragraph(abstract_text, callout_style)]]
    callout_table = Table(callout_data, colWidths=[480])
    callout_table.setStyle(TableStyle([
        ('BACKGROUND', (0, 0), (-1, -1), callout_bg),
        ('BOX', (0, 0), (-1, -1), 1, callout_border),
        ('TOPPADDING', (0, 0), (-1, -1), 10),
        ('BOTTOMPADDING', (0, 0), (-1, -1), 10),
        ('LEFTPADDING', (0, 0), (-1, -1), 12),
        ('RIGHTPADDING', (0, 0), (-1, -1), 12),
    ]))
    story.append(callout_table)

    story.append(PageBreak())

    # ==================== TABLE OF CONTENTS ====================
    story.append(Paragraph("Table of Contents", h1_style))
    story.append(Spacer(1, 6))
    
    toc_items = [
        ("1. Executive Summary & Architecture Overview", "3"),
        ("2. Prerequisites & Infrastructure Setup (Docker, Mongo, Qdrant, Redis)", "3"),
        ("3. Configuration & Environment Variables Reference", "4"),
        ("4. User Authentication & Multi-Tenant Data Isolation", "4"),
        ("5. Visual User Interface Guide & Application Walkthrough", "5"),
        ("   5.1 Screen 1: Main Studio Dashboard Overview", "5"),
        ("   5.2 Screen 2: User Authentication & Profile Modal", "6"),
        ("   5.3 Screen 3: Document Ingestion & Knowledge Base Management", "7"),
        ("   5.4 Screen 4: Real-Time Streaming Chat & Citations Drawer", "8"),
        ("   5.5 Screen 5: Bull-Board Queue Monitoring Dashboard (/admin/queues)", "9"),
        ("   5.6 Screen 6: Enterprise System Health & Diagnostics", "10"),
        ("6. Document Ingestion Engine Architecture", "11"),
        ("7. Hybrid Retrieval & Real-Time Streaming Chat", "11"),
        ("8. Multi-Provider LLMs & Vector Store Management", "12"),
        ("9. Quality Assurance & 4-Tier Testing Pyramid", "12"),
        ("10. Troubleshooting & Frequently Asked Questions", "13"),
    ]
    toc_data = []
    for title, pg in toc_items:
        toc_data.append([
            Paragraph(f"<b>{title}</b>", body_style),
            Paragraph(f"<b>{pg}</b>", ParagraphStyle('TOCPage', parent=body_style, alignment=2))
        ])
    toc_table = Table(toc_data, colWidths=[430, 50])
    toc_table.setStyle(TableStyle([
        ('VALIGN', (0, 0), (-1, -1), 'MIDDLE'),
        ('TOPPADDING', (0, 0), (-1, -1), 3),
        ('BOTTOMPADDING', (0, 0), (-1, -1), 3),
        ('LINEBELOW', (0, 0), (-1, -1), 0.5, colors.HexColor("#f1f5f9")),
    ]))
    story.append(toc_table)
    story.append(Spacer(1, 16))

    # ==================== CHAPTER 1 ====================
    story.append(Paragraph("1. Executive Summary & Architecture Overview", h1_style))
    story.append(Paragraph(
        "The <b>Multi-Provider Enterprise RAG Platform</b> is engineered for high-concurrency, "
        "multi-tenant document ingestion and semantic question answering. Built with TypeScript and Express 5, "
        "it follows a strict <b>Clean Architecture</b> division separating business domain rules, application use cases, "
        "infrastructure drivers, and presentation controllers.",
        body_style
    ))
    story.append(Paragraph("<b>System Architecture Highlights:</b>", h2_style))
    story.append(Paragraph("• <b>Clean Architecture:</b> Core (errors & logging), Domain (pure models & repository interfaces), Application (use cases), Infrastructure (MongoDB, Qdrant, Redis, BullMQ), and Presentation (controllers & routes).", bullet_style))
    story.append(Paragraph("• <b>Dual Data Segregation:</b> Scopes every document, vector chunk, and BM25 index strictly by <code>userId</code>, guaranteeing enterprise privacy across multiple users.", bullet_style))
    story.append(Paragraph("• <b>Asynchronous Ingestion:</b> Heavy parsing and embedding workloads are handled via BullMQ background workers, eliminating HTTP connection timeout risks.", bullet_style))
    story.append(Paragraph("• <b>Hybrid Retrieval Engine:</b> Blends dense semantic vector search with sparse BM25 keyword matching via Reciprocal Rank Fusion (RRF).", bullet_style))
    story.append(Paragraph("• <b>Real-Time SSE Streaming:</b> Provides sub-50ms query cache latency and live token typewriter streaming directly to client frontends.", bullet_style))
    story.append(Spacer(1, 8))

    # ==================== CHAPTER 2 ====================
    story.append(Paragraph("2. Prerequisites & Infrastructure Setup", h1_style))
    story.append(Paragraph(
        "All third-party persistence and queue services are orchestrated through Docker Compose. "
        "The system requires Node.js v20+, Docker Engine v24+, and optionally Ollama for offline generation.",
        body_style
    ))
    
    infra_table_data = [
        [Paragraph("Service", table_header_style), Paragraph("Port", table_header_style), Paragraph("Engine", table_header_style), Paragraph("Role & Description", table_header_style)],
        [Paragraph("MongoDB", table_code_style), Paragraph("27017", table_cell_style), Paragraph("mongo:7.0", table_cell_style), Paragraph("Stores user authentication records, hashed credentials, and document metadata.", table_cell_style)],
        [Paragraph("Qdrant", table_code_style), Paragraph("6333", table_cell_style), Paragraph("qdrant/qdrant:latest", table_cell_style), Paragraph("Default vector database; handles 768-dim embeddings, cosine distance, and user payload filters.", table_cell_style)],
        [Paragraph("Redis", table_code_style), Paragraph("6379", table_cell_style), Paragraph("redis:7-alpine", table_cell_style), Paragraph("Powers BullMQ ingestion queues, worker job states, and streaming pub/sub event relays.", table_cell_style)],
    ]
    infra_table = Table(infra_table_data, colWidths=[65, 45, 110, 260])
    infra_table.setStyle(TableStyle([
        ('BACKGROUND', (0, 0), (-1, 0), primary_color),
        ('GRID', (0, 0), (-1, -1), 0.5, colors.HexColor("#cbd5e1")),
        ('VALIGN', (0, 0), (-1, -1), 'TOP'),
        ('TOPPADDING', (0, 0), (-1, -1), 4),
        ('BOTTOMPADDING', (0, 0), (-1, -1), 4),
        ('ROWBACKGROUNDS', (0, 1), (-1, -1), [colors.white, colors.HexColor("#f8fafc")]),
    ]))
    story.append(infra_table)
    story.append(Spacer(1, 8))

    cmd_box = (
        "# 1. Start all container services (MongoDB, Qdrant, Redis)\n"
        "npm run services:up\n\n"
        "# 2. Stop all services when finished\n"
        "npm run services:down"
    )
    story.append(Table([[Preformatted(cmd_box, code_style)]], colWidths=[480], style=[
        ('BACKGROUND', (0, 0), (-1, -1), code_bg),
        ('BOX', (0, 0), (-1, -1), 0.75, colors.HexColor("#cbd5e1")),
        ('PADDING', (0, 0), (-1, -1), 6),
    ]))

    story.append(PageBreak())

    # ==================== CHAPTER 3 ====================
    story.append(Paragraph("3. Configuration & Environment Variables Reference", h1_style))
    story.append(Paragraph(
        "Application parameters are centralized in <code>.env</code> and validated using Zod at boot. "
        "If any mandatory variable is missing or malformed, the server halts with clear diagnostic errors.",
        body_style
    ))

    env_table_data = [
        [Paragraph("Variable", table_header_style), Paragraph("Default", table_header_style), Paragraph("Description", table_header_style)],
        [Paragraph("PORT", table_code_style), Paragraph("3000", table_cell_style), Paragraph("HTTP port for web interface & REST APIs.", table_cell_style)],
        [Paragraph("NODE_ENV", table_code_style), Paragraph("development", table_cell_style), Paragraph("Run mode ('development' or 'production').", table_cell_style)],
        [Paragraph("JWT_SECRET", table_code_style), Paragraph("[secret]", table_cell_style), Paragraph("HMAC key for signing user authentication tokens.", table_cell_style)],
        [Paragraph("MONGODB_URI", table_code_style), Paragraph("mongodb://127.0.0.1:27017/rag_db", table_cell_style), Paragraph("MongoDB connection URI for Mongoose.", table_cell_style)],
        [Paragraph("DEFAULT_VECTOR_STORE", table_code_style), Paragraph("qdrant", table_cell_style), Paragraph("Primary vector database ('qdrant' or 'local').", table_cell_style)],
        [Paragraph("QDRANT_URL", table_code_style), Paragraph("http://127.0.0.1:6333", table_cell_style), Paragraph("REST API endpoint for Qdrant vector database.", table_cell_style)],
        [Paragraph("REDIS_HOST / PORT", table_code_style), Paragraph("127.0.0.1 / 6379", table_cell_style), Paragraph("Redis host & port for BullMQ and query cache.", table_cell_style)],
        [Paragraph("DEFAULT_LLM_PROVIDER", table_code_style), Paragraph("ollama", table_cell_style), Paragraph("Primary LLM engine ('ollama', 'gemini', 'openai').", table_cell_style)],
        [Paragraph("OLLAMA_CHAT_MODEL", table_code_style), Paragraph("llama3.2", table_cell_style), Paragraph("Model tag used for conversational generation.", table_cell_style)],
        [Paragraph("OLLAMA_EMBED_MODEL", table_code_style), Paragraph("nomic-embed-text", table_cell_style), Paragraph("Model tag used for 768-dim vector embeddings.", table_cell_style)],
        [Paragraph("GEMINI_API_KEY", table_code_style), Paragraph("(optional)", table_cell_style), Paragraph("Google AI Studio API key for Gemini models.", table_cell_style)],
        [Paragraph("OPENAI_API_KEY", table_code_style), Paragraph("(optional)", table_cell_style), Paragraph("API key for OpenAI models (GPT-4o, etc.).", table_cell_style)],
        [Paragraph("OPENAI_CHAT_MODEL", table_code_style), Paragraph("gpt-4o-mini", table_cell_style), Paragraph("Chat model ('gpt-4o-mini', 'gpt-4o', 'o1-mini').", table_cell_style)],
        [Paragraph("OPENAI_EMBED_MODEL", table_code_style), Paragraph("text-embedding-3-small", table_cell_style), Paragraph("Embedding model (768-dim reduced).", table_cell_style)],
    ]
    env_table = Table(env_table_data, colWidths=[130, 140, 210])
    env_table.setStyle(TableStyle([
        ('BACKGROUND', (0, 0), (-1, 0), primary_color),
        ('GRID', (0, 0), (-1, -1), 0.5, colors.HexColor("#cbd5e1")),
        ('VALIGN', (0, 0), (-1, -1), 'TOP'),
        ('TOPPADDING', (0, 0), (-1, -1), 3),
        ('BOTTOMPADDING', (0, 0), (-1, -1), 3),
        ('ROWBACKGROUNDS', (0, 1), (-1, -1), [colors.white, colors.HexColor("#f8fafc")]),
    ]))
    story.append(env_table)
    story.append(Spacer(1, 10))

    # ==================== CHAPTER 4 ====================
    story.append(Paragraph("4. User Authentication & Multi-Tenant Data Isolation", h1_style))
    story.append(Paragraph(
        "Enterprise privacy is guaranteed through multi-tenant boundary isolation. "
        "User credentials are encrypted using <b>scrypt</b> with unique 16-byte random salts. "
        "Upon authentication, a signed JWT bearer token is issued containing the user's immutable identity.",
        body_style
    ))
    story.append(Paragraph("<b>Authentication Flow:</b>", h2_style))
    story.append(Paragraph("1. <b>Registration (POST /api/auth/register):</b> Stores user in MongoDB with unique constraints on username and email.", bullet_style))
    story.append(Paragraph("2. <b>Login (POST /api/auth/login):</b> Validates password against scrypt hash and issues JWT token.", bullet_style))
    story.append(Paragraph("3. <b>Token Usage:</b> Client attaches <code>Authorization: Bearer &lt;token&gt;</code> to all subsequent API calls.", bullet_style))
    story.append(Paragraph("4. <b>Data Scoping:</b> All queries to MongoDB, Qdrant payload filters, and BM25 index lookups are restricted to <code>userId</code>.", bullet_style))

    story.append(PageBreak())

    # ==================== CHAPTER 5: VISUAL UI GUIDE ====================
    story.append(Paragraph("5. Visual User Interface Guide & Application Walkthrough", h1_style))
    story.append(Paragraph(
        "This section provides visual walkthroughs and operational guides for all application screens, "
        "including the Web Studio interface, Authentication modal, Document Ingestion, Streaming Chat, "
        "and the BullMQ Queue Monitoring Dashboard.",
        body_style
    ))
    story.append(Spacer(1, 6))

    # --- SCREEN 1 ---
    story.append(Paragraph("5.1 Screen 1: Main Studio Dashboard Overview", h2_style))
    story.append(Paragraph(
        "The Main Studio Dashboard provides a unified control center for document ingestion, real-time "
        "hybrid search, streaming inference, and live provider diagnostics.",
        body_style
    ))
    if os.path.exists("docs/images/01_main_studio_dashboard.png"):
        story.append(RLImage("docs/images/01_main_studio_dashboard.png", width=6.5*inch, height=4.06*inch))
        story.append(Paragraph("Figure 1: Main Studio Dashboard Overview with Real-Time Provider Selectors & Diagnostics", caption_style))

    story.append(Paragraph("<b>Key Dashboard Controls:</b>", body_style))
    story.append(Paragraph("• <b>LLM Selector:</b> Toggle between Ollama (Local llama3.2) and Google Gemini (gemini-1.5-flash) instantly.", bullet_style))
    story.append(Paragraph("• <b>Vector Database Selector:</b> Switch between Qdrant (Port 6333) and Local Persistent Store on demand.", bullet_style))
    story.append(Paragraph("• <b>Queues Link:</b> One-click shortcut to launch the Bull-Board monitoring dashboard at <code>/admin/queues</code>.", bullet_style))
    story.append(Paragraph("• <b>Status Banner:</b> Real-time green indicators verifying BullMQ/Redis, Ollama, Qdrant, and MongoDB health.", bullet_style))

    story.append(PageBreak())

    # --- SCREEN 2 ---
    story.append(Paragraph("5.2 Screen 2: User Authentication & Profile Modal", h2_style))
    story.append(Paragraph(
        "The Authentication Modal secures the platform with multi-tenant user segregation. "
        "Users can register new accounts or sign in to obtain a cryptographically signed JWT token.",
        body_style
    ))
    if os.path.exists("docs/images/02_auth_modal.png"):
        story.append(RLImage("docs/images/02_auth_modal.png", width=5.5*inch, height=3.57*inch))
        story.append(Paragraph("Figure 2: Multi-Tenant User Authentication & Scrypt Encryption Modal", caption_style))

    story.append(Paragraph("<b>Authentication Guide:</b>", body_style))
    story.append(Paragraph("• <b>Sign In vs Create Account:</b> Click the tabs to switch between registration and login forms.", bullet_style))
    story.append(Paragraph("• <b>Scrypt Protection:</b> Passwords are protected using scrypt 64-byte derived keys with unique 16-byte random salts.", bullet_style))
    story.append(Paragraph("• <b>Data Privacy:</b> Documents uploaded under user <code>narendra_admin</code> cannot be seen or retrieved by other users.", bullet_style))

    story.append(PageBreak())

    # --- SCREEN 3 ---
    story.append(Paragraph("5.3 Screen 3: Document Ingestion & Knowledge Base Management", h2_style))
    story.append(Paragraph(
        "The Ingestion Engine offloads parsing, chunking, and embedding generation to asynchronous BullMQ workers. "
        "The interface reports live progress through each stage and maintains an interactive indexed document table.",
        body_style
    ))
    if os.path.exists("docs/images/03_document_ingestion_and_library.png"):
        story.append(RLImage("docs/images/03_document_ingestion_and_library.png", width=6.2*inch, height=3.83*inch))
        story.append(Paragraph("Figure 3: Asynchronous Ingestion Progress Bar & Indexed Knowledge Base Table", caption_style))

    story.append(Paragraph("<b>Document Ingestion Lifecycle:</b>", body_style))
    story.append(Paragraph("• <b>Drag & Drop Upload:</b> Accepts PDF, Markdown, Plain Text, and JSON files up to 15MB.", bullet_style))
    story.append(Paragraph("• <b>Progress Tracking:</b> Displays active BullMQ Job ID with real-time percentage completion and current stage.", bullet_style))
    story.append(Paragraph("• <b>Document Library:</b> Lists all indexed files with chunk counts, total characters, and vector database targets.", bullet_style))
    story.append(Paragraph("• <b>One-Click Delete:</b> Instantly purges metadata from MongoDB, vectors from Qdrant, and entries from BM25.", bullet_style))

    story.append(PageBreak())

    # --- SCREEN 4 ---
    story.append(Paragraph("5.4 Screen 4: Real-Time Streaming Chat & Citations Drawer", h2_style))
    story.append(Paragraph(
        "The Chat Interface combines dense vector embeddings with sparse BM25 lexical search (RRF) and streams "
        "answers token-by-token via Server-Sent Events (SSE). Each answer includes an expandable citations drawer.",
        body_style
    ))
    if os.path.exists("docs/images/04_streaming_chat_and_citations.png"):
        story.append(RLImage("docs/images/04_streaming_chat_and_citations.png", width=6.2*inch, height=4.05*inch))
        story.append(Paragraph("Figure 4: Real-Time SSE Token Streaming Answer with Expandable Source Citations", caption_style))

    story.append(Paragraph("<b>Conversational Query Features:</b>", body_style))
    story.append(Paragraph("• <b>Typewriter Streaming:</b> Answers render progressively with sub-300ms initial latency.", bullet_style))
    story.append(Paragraph("• <b>Verified Source Citations:</b> Displays source filename, chunk ID, match percentage (e.g. 98%), and exact excerpt.", bullet_style))
    story.append(Paragraph("• <b>Query Caching:</b> Repeat questions are served from the high-speed cache in under 50ms.", bullet_style))

    story.append(PageBreak())

    # --- SCREEN 5 ---
    story.append(Paragraph("5.5 Screen 5: Bull-Board Queue Monitoring Dashboard (/admin/queues)", h2_style))
    story.append(Paragraph(
        "Bull-Board provides visual queue monitoring for BullMQ queues backed by Redis 7. Administrators can "
        "inspect active worker jobs, execution durations, retries, and failure stack traces in real time.",
        body_style
    ))
    if os.path.exists("docs/images/05_bullboard_queues_dashboard.png"):
        story.append(RLImage("docs/images/05_bullboard_queues_dashboard.png", width=6.5*inch, height=3.90*inch))
        story.append(Paragraph("Figure 5: Bull-Board Visual Monitoring Dashboard at http://localhost:3000/admin/queues", caption_style))

    story.append(Paragraph("<b>Queue Administration Controls:</b>", body_style))
    story.append(Paragraph("• <b>Queue Switcher:</b> Monitor <code>ingestion_queue</code> (document processing) and <code>chat_queue</code> (LLM generation).", bullet_style))
    story.append(Paragraph("• <b>Metric Tiles:</b> Real-time counters for Active, Waiting, Completed, Failed, Delayed, and Paused tasks.", bullet_style))
    story.append(Paragraph("• <b>Job Inspection:</b> Expand any job card to examine input payload parameters, duration in milliseconds, and outputs.", bullet_style))
    story.append(Paragraph("• <b>Queue Maintenance:</b> Execute 'Retry Failed' or 'Clean Queue' operations directly from the web interface.", bullet_style))

    story.append(PageBreak())

    # --- SCREEN 6 ---
    story.append(Paragraph("5.6 Screen 6: Enterprise System Health & Diagnostics", h2_style))
    story.append(Paragraph(
        "The platform includes built-in container orchestration health probes and runtime diagnostics "
        "accessible via REST API endpoints and visual status cards.",
        body_style
    ))
    if os.path.exists("docs/images/06_system_health_diagnostics.png"):
        story.append(RLImage("docs/images/06_system_health_diagnostics.png", width=6.0*inch, height=3.48*inch))
        story.append(Paragraph("Figure 6: Enterprise System Health & Diagnostics Probes (/health and /api/status)", caption_style))

    story.append(Paragraph("<b>Probes & Endpoints:</b>", body_style))
    story.append(Paragraph("• <b>Liveness Probe (GET /health):</b> Returns HTTP 200 with connection state of MongoDB, Redis, and default vector store.", bullet_style))
    story.append(Paragraph("• <b>Readiness Diagnostics (GET /api/status):</b> Verifies connectivity to Ollama, Gemini API, and Qdrant cluster.", bullet_style))

    story.append(PageBreak())

    # ==================== CHAPTER 6 ====================
    story.append(Paragraph("6. Document Ingestion Engine Architecture", h1_style))
    story.append(Paragraph(
        "Ingesting large PDF documents requires significant CPU and memory. The platform offloads "
        "heavy parsing and embedding to <b>BullMQ</b> background workers backed by Redis 7.",
        body_style
    ))
    story.append(Paragraph("<b>Ingestion Workflow:</b>", h2_style))
    story.append(Paragraph("• <b>Step 1 - File Upload:</b> Multipart form-data uploaded via <code>POST /api/documents/upload</code>.", bullet_style))
    story.append(Paragraph("• <b>Step 2 - BullMQ Enqueue:</b> Job is queued with unique <code>jobId</code>; HTTP 202 is returned to client instantly.", bullet_style))
    story.append(Paragraph("• <b>Step 3 - Extraction & Chunking:</b> Worker parses document and breaks it into overlapping segments (chunk size: 800, overlap: 150).", bullet_style))
    story.append(Paragraph("• <b>Step 4 - Vector Upsert:</b> Generates embeddings and upserts into Qdrant collection <code>rag_documents</code>.", bullet_style))
    story.append(Paragraph("• <b>Step 5 - Sparse BM25 Indexing:</b> Tokens are indexed in the in-memory lexical index for hybrid search.", bullet_style))
    story.append(Paragraph("• <b>Step 6 - Progress Tracking:</b> Clients poll <code>GET /api/jobs/:id</code> or monitor live in the Bull-Board dashboard.", bullet_style))
    story.append(Spacer(1, 10))

    # ==================== CHAPTER 7 ====================
    story.append(Paragraph("7. Hybrid Retrieval & Real-Time Streaming Chat", h1_style))
    story.append(Paragraph(
        "To maximize search accuracy, the platform combines dense vector embeddings with sparse BM25 lexical search "
        "using <b>Reciprocal Rank Fusion (RRF)</b>.",
        body_style
    ))
    
    rrf_box = (
        "RRF Formula:\n"
        "  Score(d) = SUM [ 1 / (60 + Rank_vector(d)) + 1 / (60 + Rank_bm25(d)) ]\n\n"
        "Benefits:\n"
        "  - Captures high-level semantic intent via dense vectors\n"
        "  - Preserves exact model numbers, error codes, and names via BM25\n"
        "  - Immune to arbitrary score scale differences between engines"
    )
    story.append(Table([[Preformatted(rrf_box, code_style)]], colWidths=[480], style=[
        ('BACKGROUND', (0, 0), (-1, -1), code_bg),
        ('BOX', (0, 0), (-1, -1), 0.75, colors.HexColor("#cbd5e1")),
        ('PADDING', (0, 0), (-1, -1), 8),
    ]))
    story.append(Spacer(1, 8))

    story.append(Paragraph("<b>Server-Sent Events (SSE) Streaming Format:</b>", h2_style))
    sse_table_data = [
        [Paragraph("Event Name", table_header_style), Paragraph("Payload Data", table_header_style), Paragraph("Description", table_header_style)],
        [Paragraph("init", table_code_style), Paragraph("{ question, cached, latencyMs }", table_cell_style), Paragraph("Initial handshake with cache status and timing.", table_cell_style)],
        [Paragraph("citations", table_code_style), Paragraph("{ citations: [ { filename, text, score } ] }", table_cell_style), Paragraph("Verified document chunks and match percentages.", table_cell_style)],
        [Paragraph("delta", table_code_style), Paragraph("{ token: ' word' }", table_cell_style), Paragraph("Real-time token generation for typewriter effect.", table_cell_style)],
        [Paragraph("done", table_code_style), Paragraph("{ totalTokens, durationMs }", table_cell_style), Paragraph("Final execution completion signal.", table_cell_style)],
    ]
    sse_table = Table(sse_table_data, colWidths=[70, 180, 230])
    sse_table.setStyle(TableStyle([
        ('BACKGROUND', (0, 0), (-1, 0), secondary_color),
        ('GRID', (0, 0), (-1, -1), 0.5, colors.HexColor("#cbd5e1")),
        ('VALIGN', (0, 0), (-1, -1), 'TOP'),
        ('TOPPADDING', (0, 0), (-1, -1), 4),
        ('BOTTOMPADDING', (0, 0), (-1, -1), 4),
        ('ROWBACKGROUNDS', (0, 1), (-1, -1), [colors.white, colors.HexColor("#f8fafc")]),
    ]))
    story.append(sse_table)

    story.append(PageBreak())

    # ==================== CHAPTER 8 ====================
    story.append(Paragraph("8. Multi-Provider LLMs & Vector Store Management", h1_style))
    story.append(Paragraph(
        "Users and administrators can dynamically switch LLM models and vector storage engines "
        "at runtime without restarting the backend.",
        body_style
    ))
    story.append(Paragraph("• <b>Ollama (Local Offline):</b> Complete data confidentiality; runs on local GPU/CPU with <code>llama3.2</code> and <code>nomic-embed-text</code>.", bullet_style))
    story.append(Paragraph("• <b>Google Gemini:</b> High-speed cloud generation using <code>gemini-1.5-flash</code> and <code>text-embedding-004</code>.", bullet_style))
    story.append(Paragraph("• <b>OpenAI Enterprise:</b> Multi-model intelligence supporting <code>gpt-4o-mini</code> (default streaming), <code>gpt-4o</code> (frontier multimodal), and <code>o1-mini</code> (deep reasoning) with 768-dim reduced embeddings (<code>text-embedding-3-small</code>).", bullet_style))
    story.append(Paragraph("• <b>Qdrant (Default):</b> Scalable vector database with payload filtering by <code>userId</code>.", bullet_style))
    story.append(Paragraph("• <b>Local Vector Store:</b> Embedded persistent JSON vector store for zero-setup deployments.", bullet_style))
    story.append(Spacer(1, 10))

    # ==================== CHAPTER 9 ====================
    story.append(Paragraph("9. Quality Assurance & 4-Tier Testing Pyramid", h1_style))
    story.append(Paragraph(
        "The system is validated by an automated 4-tier testing pyramid implemented with Vitest and Supertest.",
        body_style
    ))

    test_pyramid_data = [
        [Paragraph("Tier", table_header_style), Paragraph("Scope", table_header_style), Paragraph("Tests", table_header_style), Paragraph("Command", table_header_style)],
        [Paragraph("Tier 1: Unit", table_code_style), Paragraph("AppError, BM25, Chunker, Scrypt Crypto, RRF, OpenAI Provider, Use Cases", table_cell_style), Paragraph("33 tests", table_cell_style), Paragraph("npm run test:unit", table_code_style)],
        [Paragraph("Tier 2: Integration", table_code_style), Paragraph("Mongo Repositories, Qdrant Adapter, Cache, Storage", table_cell_style), Paragraph("10 tests", table_cell_style), Paragraph("npm run test:integration", table_code_style)],
        [Paragraph("Tier 3: API Contracts", table_code_style), Paragraph("Auth endpoints, Document upload/list, Health, Rate Limiter", table_cell_style), Paragraph("13 tests", table_cell_style), Paragraph("npm run test:api", table_code_style)],
        [Paragraph("Tier 4: E2E Lifecycle", table_code_style), Paragraph("Multi-user registration, upload, isolation, and search", table_cell_style), Paragraph("4 tests", table_cell_style), Paragraph("npm run test:e2e", table_code_style)],
    ]
    test_table = Table(test_pyramid_data, colWidths=[90, 200, 60, 130])
    test_table.setStyle(TableStyle([
        ('BACKGROUND', (0, 0), (-1, 0), primary_color),
        ('GRID', (0, 0), (-1, -1), 0.5, colors.HexColor("#cbd5e1")),
        ('VALIGN', (0, 0), (-1, -1), 'TOP'),
        ('TOPPADDING', (0, 0), (-1, -1), 4),
        ('BOTTOMPADDING', (0, 0), (-1, -1), 4),
        ('ROWBACKGROUNDS', (0, 1), (-1, -1), [colors.white, colors.HexColor("#f8fafc")]),
    ]))
    story.append(test_table)
    story.append(Spacer(1, 10))

    # ==================== CHAPTER 10 ====================
    story.append(Paragraph("10. Troubleshooting & Frequently Asked Questions", h1_style))
    
    faq_data = [
        ("Q: What if MongoDB is offline when starting the server?",
         "A: The application incorporates automatic Repository Resilience. If MongoDB is unreachable, "
         "the system logs an alert and automatically routes user authentication through the local JSON store "
         "(./data/users.json), allowing offline local testing and development to continue seamlessly."),
        ("Q: What happens if Redis is not running?",
         "A: Ingestion jobs switch seamlessly to Direct Synchronous Ingestion. Files are parsed, chunked, "
         "and indexed synchronously in the upload request without throwing errors."),
        ("Q: How do I fix 'connect ECONNREFUSED 127.0.0.1:6333'?",
         "A: Qdrant container is not running. Launch it with 'npm run qdrant:up' or 'npm run services:up'."),
        ("Q: Are documents accessible between different users?",
         "A: No. All document chunks and searches are segregated strictly by authenticated userId. "
         "User B cannot view or search documents uploaded by User A under any circumstances."),
    ]
    
    for q, a in faq_data:
        faq_box = [
            [Paragraph(f"<b>{q}</b>", ParagraphStyle('FAQ_Q', parent=body_style, fontName='Helvetica-Bold', textColor=primary_color))],
            [Paragraph(a, ParagraphStyle('FAQ_A', parent=body_style, textColor=text_dark))]
        ]
        t = Table(faq_box, colWidths=[480])
        t.setStyle(TableStyle([
            ('BACKGROUND', (0, 0), (-1, -1), colors.HexColor("#f8fafc")),
            ('BOX', (0, 0), (-1, -1), 0.5, colors.HexColor("#cbd5e1")),
            ('TOPPADDING', (0, 0), (-1, -1), 5),
            ('BOTTOMPADDING', (0, 0), (-1, -1), 5),
            ('LEFTPADDING', (0, 0), (-1, -1), 8),
            ('RIGHTPADDING', (0, 0), (-1, -1), 8),
        ]))
        story.append(t)
        story.append(Spacer(1, 6))

    story.append(Spacer(1, 14))
    author_signoff = Paragraph(
        "<b>Multi-Provider Enterprise RAG Platform</b><br/>"
        "<i>Authored by Narendra  |  Enterprise RAG Studio  |  November 2026</i>",
        ParagraphStyle('Signoff', parent=body_style, alignment=1, textColor=secondary_color)
    )
    story.append(author_signoff)

    # Build PDF with dynamic header/footer and page count
    doc.build(story, canvasmaker=NumberedCanvas)
    print(f"Successfully generated: {output_filename}")

if __name__ == "__main__":
    out_file = sys.argv[1] if len(sys.argv) > 1 else "USER_MANUAL.pdf"
    create_user_manual_pdf(out_file)
