import os
from PIL import Image, ImageDraw, ImageFont

def get_fonts():
    font_dir = "C:/Windows/Fonts"
    try:
        f_title = ImageFont.truetype(f"{font_dir}/segoeuib.ttf", 22)
        f_h1 = ImageFont.truetype(f"{font_dir}/segoeuib.ttf", 18)
        f_h2 = ImageFont.truetype(f"{font_dir}/segoeuib.ttf", 15)
        f_body = ImageFont.truetype(f"{font_dir}/segoeui.ttf", 13)
        f_body_b = ImageFont.truetype(f"{font_dir}/segoeuib.ttf", 13)
        f_small = ImageFont.truetype(f"{font_dir}/segoeui.ttf", 11)
        f_small_b = ImageFont.truetype(f"{font_dir}/segoeuib.ttf", 11)
        f_code = ImageFont.truetype(f"{font_dir}/consola.ttf", 12)
        f_code_b = ImageFont.truetype(f"{font_dir}/consolab.ttf", 12)
    except:
        f_title = ImageFont.load_default()
        f_h1 = f_h2 = f_body = f_body_b = f_small = f_small_b = f_code = f_code_b = f_title
    return {
        "title": f_title, "h1": f_h1, "h2": f_h2,
        "body": f_body, "body_b": f_body_b,
        "small": f_small, "small_b": f_small_b,
        "code": f_code, "code_b": f_code_b
    }

# Theme Colors
BG_DARK = (15, 23, 42)        # #0f172a
CARD_BG = (30, 41, 59)        # #1e293b
CARD_BORDER = (51, 65, 85)    # #334155
INPUT_BG = (15, 23, 42)       # #0f172a
TEXT_WHITE = (248, 250, 252)  # #f8fafc
TEXT_MUTED = (148, 163, 184)  # #94a3b8
ACCENT_BLUE = (14, 165, 233)  # #0ea5e9
ACCENT_CYAN = (56, 189, 248)  # #38bdf8
SUCCESS_GREEN = (16, 185, 129)# #10b981
WARNING_AMBER = (245, 158, 11)# #f59e0b
DANGER_RED = (239, 68, 68)    # #ef4444
PURPLE_BADGE = (168, 85, 247) # #a855f7

def draw_rounded_rect(draw, bbox, radius, fill, outline=None, width=1):
    draw.rounded_rectangle(bbox, radius=radius, fill=fill, outline=outline, width=width)

def draw_header(draw, W, fonts, active_tab="studio"):
    # Header container
    draw.rectangle([0, 0, W, 70], fill=(20, 29, 47), outline=(51, 65, 85), width=1)
    
    # Logo & App Title
    draw_rounded_rect(draw, [20, 15, 56, 51], 8, ACCENT_BLUE)
    draw.text((28, 20), "⚡", font=fonts["h1"], fill=(255, 255, 255))
    
    draw.text((66, 15), "RAG Studio", font=fonts["h1"], fill=TEXT_WHITE)
    draw.text((66, 38), "Multi-Provider Architecture • Node.js • TypeScript • Express 5", font=fonts["small"], fill=TEXT_MUTED)
    
    # Top Controls (LLM Selector, Vector DB, Queues link, User Profile)
    # 1. LLM Select
    draw_rounded_rect(draw, [470, 16, 640, 52], 6, INPUT_BG, CARD_BORDER, 1)
    draw.text((478, 20), "LLM & Embeddings:", font=fonts["small"], fill=TEXT_MUTED)
    draw.text((478, 33), "Ollama (Llama 3.2)  ▾", font=fonts["small_b"], fill=ACCENT_CYAN)

    # 2. Vector DB Select
    draw_rounded_rect(draw, [650, 16, 820, 52], 6, INPUT_BG, CARD_BORDER, 1)
    draw.text((658, 20), "Vector Database:", font=fonts["small"], fill=TEXT_MUTED)
    draw.text((658, 33), "Qdrant (Port 6333)  ▾", font=fonts["small_b"], fill=SUCCESS_GREEN)

    # 3. Queues Link
    draw_rounded_rect(draw, [830, 20, 930, 50], 6, (39, 39, 42), (82, 82, 91), 1)
    draw.text((845, 26), "📊 Queues", font=fonts["body_b"], fill=TEXT_WHITE)

    # 4. User Profile
    draw_rounded_rect(draw, [940, 20, 1070, 50], 20, (14, 116, 144), ACCENT_BLUE, 1)
    draw.text((952, 26), "👤 Narendra", font=fonts["body_b"], fill=(255, 255, 255))

    # 5. Refresh
    draw_rounded_rect(draw, [1080, 20, 1115, 50], 6, INPUT_BG, CARD_BORDER, 1)
    draw.text((1091, 26), "🔄", font=fonts["body"], fill=TEXT_WHITE)

    # Status Banner
    draw.rectangle([0, 70, W, 100], fill=(15, 23, 42))
    draw.line([0, 100, W, 100], fill=CARD_BORDER, width=1)
    
    # Status badges
    draw.ellipse([25, 81, 33, 89], fill=SUCCESS_GREEN)
    draw.text((38, 77), "Queue: BullMQ (Redis 7) Connected", font=fonts["small"], fill=TEXT_MUTED)

    draw.ellipse([270, 81, 278, 89], fill=SUCCESS_GREEN)
    draw.text((283, 77), "LLM: Ollama (llama3.2 & nomic-embed-text) Ready", font=fonts["small"], fill=TEXT_MUTED)

    draw.ellipse([570, 81, 578, 89], fill=SUCCESS_GREEN)
    draw.text((583, 77), "Vector DB: Qdrant Connected (Collection: rag_documents)", font=fonts["small"], fill=TEXT_MUTED)

    draw.ellipse([920, 81, 928, 89], fill=SUCCESS_GREEN)
    draw.text((933, 77), "Database: MongoDB 7.0 Active", font=fonts["small"], fill=TEXT_MUTED)

# ==============================================================================
# Screen 1: Main Studio Dashboard Overview
# ==============================================================================
def generate_screen1_dashboard(out_path, fonts):
    W, H = 1200, 750
    img = Image.new("RGB", (W, H), BG_DARK)
    draw = ImageDraw.Draw(img)
    draw_header(draw, W, fonts)

    # Left Column (Document Management)
    draw_rounded_rect(draw, [20, 115, 430, 340], 10, CARD_BG, CARD_BORDER)
    draw.text((36, 130), "📄 Ingest Document", font=fonts["h2"], fill=TEXT_WHITE)
    draw.text((36, 155), "Upload PDF, TXT, MD, or JSON to chunk, embed, and index.", font=fonts["small"], fill=TEXT_MUTED)

    # Dropzone
    draw_rounded_rect(draw, [36, 180, 414, 315], 8, INPUT_BG, CARD_BORDER, 2)
    draw.text((195, 205), "☁️", font=fonts["title"], fill=ACCENT_CYAN)
    draw.text((140, 245), "Drag & drop files here", font=fonts["body_b"], fill=TEXT_WHITE)
    draw.text((115, 270), "or click to browse (.pdf, .txt, .md, .json)", font=fonts["small"], fill=TEXT_MUTED)

    # Left Column (Knowledge Base Library)
    draw_rounded_rect(draw, [20, 360, 430, 725], 10, CARD_BG, CARD_BORDER)
    draw.text((36, 375), "📚 Knowledge Base (Indexed)", font=fonts["h2"], fill=TEXT_WHITE)
    draw_rounded_rect(draw, [350, 372, 414, 396], 4, INPUT_BG, CARD_BORDER)
    draw.text((362, 376), "Refresh", font=fonts["small"], fill=TEXT_MUTED)

    # Document rows
    docs = [
        ("narvex_handbook.md", "8 chunks • 4,210 chars", "Qdrant", SUCCESS_GREEN),
        ("quarterly_financials_2026.pdf", "16 chunks • 12,850 chars", "Qdrant", SUCCESS_GREEN),
        ("cloud_architecture_spec.md", "11 chunks • 8,920 chars", "Qdrant", SUCCESS_GREEN),
        ("company_policies_faq.txt", "5 chunks • 3,400 chars", "Qdrant", SUCCESS_GREEN)
    ]
    y = 410
    for doc_name, meta, store, color in docs:
        draw_rounded_rect(draw, [36, y, 414, y + 68], 6, INPUT_BG, CARD_BORDER)
        draw.text((50, y + 10), doc_name, font=fonts["body_b"], fill=TEXT_WHITE)
        draw.text((50, y + 30), meta, font=fonts["small"], fill=TEXT_MUTED)
        
        # Store tag
        draw_rounded_rect(draw, [50, y + 46, 105, y + 62], 3, (16, 42, 34))
        draw.text((56, y + 48), store, font=fonts["small"], fill=color)

        # Delete icon button
        draw_rounded_rect(draw, [375, y + 20, 402, y + 48], 4, (45, 25, 30), (120, 40, 50))
        draw.text((383, y + 26), "🗑", font=fonts["small"], fill=DANGER_RED)
        y += 76

    # Right Column: Chat Section
    draw_rounded_rect(draw, [450, 115, 1180, 725], 10, CARD_BG, CARD_BORDER)
    
    # Chat Header
    draw.text((475, 130), "💬 Hybrid RAG Query & Streaming Chat", font=fonts["h2"], fill=TEXT_WHITE)
    
    # Suggestion Chips
    chips = [("💡 Summarize Handbook", 780), ("🔍 Vacation Policy", 930), ("📐 Tech Stack", 1060)]
    for text, cx in chips:
        draw_rounded_rect(draw, [cx, 126, cx + 115, 150], 12, INPUT_BG, CARD_BORDER)
        draw.text((cx + 10, 131), text, font=fonts["small"], fill=ACCENT_CYAN)

    draw.line([450, 160, 1180, 160], fill=CARD_BORDER, width=1)

    # Chat Messages Area
    # Message 1: Bot greeting
    draw_rounded_rect(draw, [475, 180, 505, 210], 15, ACCENT_BLUE)
    draw.text((483, 186), "🤖", font=fonts["small"], fill=(255, 255, 255))
    
    draw_rounded_rect(draw, [515, 175, 1150, 240], 8, (24, 32, 47), CARD_BORDER)
    draw.text((530, 186), "Hello Narendra! Welcome to the Multi-Provider Enterprise RAG Studio.", font=fonts["body_b"], fill=TEXT_WHITE)
    draw.text((530, 206), "Ask questions about your uploaded documents. Citations and similarity scores will stream in real time.", font=fonts["body"], fill=TEXT_MUTED)

    # Message 2: User question
    draw_rounded_rect(draw, [1120, 260, 1150, 290], 15, (2, 132, 199))
    draw.text((1127, 266), "👤", font=fonts["small"], fill=(255, 255, 255))

    draw_rounded_rect(draw, [650, 255, 1110, 298], 8, (14, 116, 144))
    draw.text((665, 268), "Summarize our remote work and equipment reimbursement policy.", font=fonts["body_b"], fill=(255, 255, 255))

    # Message 3: Assistant streaming response with citations
    draw_rounded_rect(draw, [475, 315, 505, 345], 15, ACCENT_BLUE)
    draw.text((483, 321), "🤖", font=fonts["small"], fill=(255, 255, 255))

    draw_rounded_rect(draw, [515, 310, 1150, 600], 8, (24, 32, 47), CARD_BORDER)
    draw.text((530, 322), "Based on the verified knowledge base in narvex_handbook.md:", font=fonts["body_b"], fill=TEXT_WHITE)
    
    response_text = [
        "1. Remote Work Eligibility: Full-time engineering and product staff may work remotely",
        "   with team lead alignment. Core collaboration hours are 10:00 AM - 4:00 PM EST.",
        "2. Home Office Allowance: A one-time stipend of $1,500 is provided for desk/monitor setup.",
        "3. Technology Refresh: Hardware is refreshed every 24 months, including laptop & accessories.",
        "4. Expense Submission: Submit receipts through the internal portal within 30 days of purchase."
    ]
    ry = 346
    for line in response_text:
        draw.text((530, ry), line, font=fonts["body"], fill=TEXT_WHITE)
        ry += 19

    # Citations Accordion
    draw_rounded_rect(draw, [530, 460, 1130, 580], 6, INPUT_BG, (3, 105, 161), 1)
    draw.text((545, 470), "▼ 2 Sources Referenced (Verified Citations)", font=fonts["small_b"], fill=ACCENT_CYAN)
    
    # Citation Box 1
    draw_rounded_rect(draw, [545, 492, 1115, 532], 4, (20, 29, 47), CARD_BORDER)
    draw.text((555, 497), "📄 narvex_handbook.md (Chunk #3)", font=fonts["small_b"], fill=TEXT_WHITE)
    draw_rounded_rect(draw, [1030, 496, 1105, 514], 3, (16, 42, 34))
    draw.text((1038, 498), "96% Match", font=fonts["small_b"], fill=SUCCESS_GREEN)
    draw.text((555, 514), "\"Section 4.2 - Home Office Allowance: A one-time allowance of $1,500 is allotted...\"", font=fonts["small"], fill=TEXT_MUTED)

    # Citation Box 2
    draw_rounded_rect(draw, [545, 538, 1115, 574], 4, (20, 29, 47), CARD_BORDER)
    draw.text((555, 542), "📄 company_policies_faq.txt (Chunk #1)", font=fonts["small_b"], fill=TEXT_WHITE)
    draw_rounded_rect(draw, [1030, 542, 1105, 560], 3, (16, 42, 34))
    draw.text((1038, 544), "91% Match", font=fonts["small_b"], fill=SUCCESS_GREEN)
    draw.text((555, 558), "\"FAQ 12 - Technology stipend eligibility and reimbursement claim guidelines...\"", font=fonts["small"], fill=TEXT_MUTED)

    # Bottom Chat Input Form
    draw_rounded_rect(draw, [475, 630, 1150, 705], 8, INPUT_BG, CARD_BORDER, 2)
    draw.text((490, 642), "Ask a question about your uploaded documents...", font=fonts["body"], fill=TEXT_MUTED)
    
    # Send Button
    draw_rounded_rect(draw, [1060, 642, 1135, 692], 6, ACCENT_BLUE)
    draw.text((1080, 655), "Send ➤", font=fonts["body_b"], fill=(255, 255, 255))

    img.save(out_path, "PNG")
    print(f"Generated: {out_path}")

# ==============================================================================
# Screen 2: User Authentication & Registration Modal
# ==============================================================================
def generate_screen2_auth(out_path, fonts):
    W, H = 1000, 650
    img = Image.new("RGB", (W, H), (10, 15, 28))
    draw = ImageDraw.Draw(img)

    # Background header imitation
    draw.rectangle([0, 0, W, 60], fill=(20, 29, 47))
    draw.text((25, 20), "⚡ RAG Studio", font=fonts["h1"], fill=TEXT_WHITE)
    
    # Semi-transparent backdrop effect
    for y in range(60, H):
        draw.line([0, y, W, y], fill=(12, 18, 34))

    # Centered Modal Card
    mx1, my1, mx2, my2 = 270, 90, 730, 560
    draw_rounded_rect(draw, [mx1, my1, mx2, my2], 12, CARD_BG, (56, 189, 248), 2)

    # Modal Header
    draw.text((mx1 + 30, my1 + 25), "🔐 Sign In to RAG Studio", font=fonts["h1"], fill=TEXT_WHITE)
    draw.text((mx2 - 40, my1 + 25), "✕", font=fonts["h2"], fill=TEXT_MUTED)

    # Tabs (Sign In / Create Account)
    draw_rounded_rect(draw, [mx1 + 30, my1 + 65, mx1 + 210, my1 + 100], 6, (2, 132, 199))
    draw.text((mx1 + 75, my1 + 74), "Sign In", font=fonts["body_b"], fill=(255, 255, 255))

    draw_rounded_rect(draw, [mx1 + 225, my1 + 65, mx1 + 430, my1 + 100], 6, INPUT_BG, CARD_BORDER)
    draw.text((mx1 + 260, my1 + 74), "Create Account", font=fonts["body_b"], fill=TEXT_MUTED)

    # Form Fields
    # 1. Username
    draw.text((mx1 + 30, my1 + 120), "Username", font=fonts["body_b"], fill=TEXT_WHITE)
    draw_rounded_rect(draw, [mx1 + 30, my1 + 145, mx2 - 30, my1 + 190], 6, INPUT_BG, CARD_BORDER)
    draw.text((mx1 + 45, my1 + 158), "narendra_admin", font=fonts["body"], fill=TEXT_WHITE)

    # 2. Email Address (Disabled / Optional in Sign In)
    draw.text((mx1 + 30, my1 + 205), "Email Address", font=fonts["body_b"], fill=TEXT_WHITE)
    draw_rounded_rect(draw, [mx1 + 30, my1 + 230, mx2 - 30, my1 + 275], 6, INPUT_BG, CARD_BORDER)
    draw.text((mx1 + 45, my1 + 243), "narendra@example.com", font=fonts["body"], fill=TEXT_WHITE)

    # 3. Password
    draw.text((mx1 + 30, my1 + 290), "Password", font=fonts["body_b"], fill=TEXT_WHITE)
    draw_rounded_rect(draw, [mx1 + 30, my1 + 315, mx2 - 30, my1 + 360], 6, INPUT_BG, CARD_BORDER)
    draw.text((mx1 + 45, my1 + 328), "••••••••••••••••", font=fonts["body"], fill=TEXT_WHITE)

    # Security Badge Box
    draw_rounded_rect(draw, [mx1 + 30, my1 + 380, mx2 - 30, my1 + 430], 6, (18, 30, 48), (3, 105, 161), 1)
    draw.text((mx1 + 45, my1 + 392), "🛡️ Multi-Tenant Protection Active", font=fonts["small_b"], fill=ACCENT_CYAN)
    draw.text((mx1 + 45, my1 + 408), "Scrypt 64-byte key derivation & JWT Bearer token data isolation.", font=fonts["small"], fill=TEXT_MUTED)

    # Submit Button
    draw_rounded_rect(draw, [mx1 + 30, my1 + 450, mx2 - 30, my1 + 500], 8, ACCENT_BLUE)
    draw.text((mx1 + 180, my1 + 465), "Sign In to Account", font=fonts["body_b"], fill=(255, 255, 255))

    img.save(out_path, "PNG")
    print(f"Generated: {out_path}")

# ==============================================================================
# Screen 3: Document Ingestion & Background Queue
# ==============================================================================
def generate_screen3_ingestion(out_path, fonts):
    W, H = 1100, 680
    img = Image.new("RGB", (W, H), BG_DARK)
    draw = ImageDraw.Draw(img)
    draw_header(draw, W, fonts)

    # Main Card
    draw_rounded_rect(draw, [40, 120, 1060, 650], 10, CARD_BG, CARD_BORDER)
    draw.text((65, 140), "📄 Asynchronous Document Ingestion Engine", font=fonts["h1"], fill=TEXT_WHITE)
    draw.text((65, 168), "Powered by BullMQ background workers with Redis 7 & Qdrant vector database upserts.", font=fonts["body"], fill=TEXT_MUTED)

    # Active Ingestion Progress Box
    draw_rounded_rect(draw, [65, 200, 1035, 340], 8, INPUT_BG, (14, 165, 233), 2)
    draw.text((90, 218), "⏳ Active Ingestion Job: #job_7b9a4c12", font=fonts["h2"], fill=ACCENT_CYAN)
    draw.text((90, 242), "File: enterprise_security_standards_2026.pdf  •  Size: 4.8 MB  •  User: usr_narendra", font=fonts["small"], fill=TEXT_MUTED)

    # Progress Bar
    draw_rounded_rect(draw, [90, 270, 1010, 290], 10, (30, 41, 59))
    draw_rounded_rect(draw, [90, 270, 850, 290], 10, ACCENT_BLUE) # 80% progress
    draw.text((900, 272), "85% Complete", font=fonts["small_b"], fill=TEXT_WHITE)

    # Pipeline Steps Indicator
    steps = [
        ("✓ Extracting Text", SUCCESS_GREEN),
        ("✓ Recursive Chunking (150 overlap)", SUCCESS_GREEN),
        ("✓ Batch Embeddings (Ollama 768d)", SUCCESS_GREEN),
        ("● Upserting to Qdrant...", ACCENT_CYAN),
        ("○ Invalidate User Cache", TEXT_MUTED)
    ]
    sx = 90
    for s_name, s_color in steps:
        draw.text((sx, 305), s_name, font=fonts["small_b"], fill=s_color)
        sx += 185

    # Knowledge Base Library Table
    draw.text((65, 365), "📚 Indexed Documents in MongoDB & Qdrant", font=fonts["h2"], fill=TEXT_WHITE)
    
    # Table Header
    ty = 400
    draw.rectangle([65, ty, 1035, ty + 36], fill=(20, 29, 47))
    draw.text((80, ty + 10), "Document ID", font=fonts["small_b"], fill=TEXT_MUTED)
    draw.text((220, ty + 10), "Filename", font=fonts["small_b"], fill=TEXT_MUTED)
    draw.text((500, ty + 10), "Chunks", font=fonts["small_b"], fill=TEXT_MUTED)
    draw.text((600, ty + 10), "Characters", font=fonts["small_b"], fill=TEXT_MUTED)
    draw.text((720, ty + 10), "Vector Store", font=fonts["small_b"], fill=TEXT_MUTED)
    draw.text((850, ty + 10), "Status", font=fonts["small_b"], fill=TEXT_MUTED)
    draw.text((960, ty + 10), "Action", font=fonts["small_b"], fill=TEXT_MUTED)

    rows = [
        ("doc_e4a19b02", "narvex_handbook.md", "8 chunks", "4,210 chars", "Qdrant", "indexed", SUCCESS_GREEN),
        ("doc_8c12f019", "quarterly_financials_2026.pdf", "16 chunks", "12,850 chars", "Qdrant", "indexed", SUCCESS_GREEN),
        ("doc_3b99aa71", "cloud_architecture_spec.md", "11 chunks", "8,920 chars", "Qdrant", "indexed", SUCCESS_GREEN),
        ("doc_11fa4432", "company_policies_faq.txt", "5 chunks", "3,400 chars", "Qdrant", "indexed", SUCCESS_GREEN),
    ]
    ry = ty + 36
    for did, fname, chunks, chars, vstore, status, sc in rows:
        draw.rectangle([65, ry, 1035, ry + 44], fill=INPUT_BG if ry % 2 == 0 else (22, 31, 49))
        draw.line([65, ry + 44, 1035, ry + 44], fill=CARD_BORDER, width=1)
        draw.text((80, ry + 14), did, font=fonts["code"], fill=ACCENT_CYAN)
        draw.text((220, ry + 14), fname, font=fonts["body_b"], fill=TEXT_WHITE)
        draw.text((500, ry + 14), chunks, font=fonts["body"], fill=TEXT_MUTED)
        draw.text((600, ry + 14), chars, font=fonts["body"], fill=TEXT_MUTED)
        draw.text((720, ry + 14), vstore, font=fonts["body_b"], fill=SUCCESS_GREEN)
        
        # Status Pill
        draw_rounded_rect(draw, [850, ry + 10, 920, ry + 32], 4, (16, 42, 34))
        draw.text((862, ry + 14), status, font=fonts["small_b"], fill=sc)

        # Delete Action
        draw_rounded_rect(draw, [960, ry + 8, 1010, ry + 34], 4, (45, 25, 30), (120, 40, 50))
        draw.text((972, ry + 12), "Delete", font=fonts["small"], fill=DANGER_RED)

        ry += 45

    img.save(out_path, "PNG")
    print(f"Generated: {out_path}")

# ==============================================================================
# Screen 4: Streaming Chat & Citations
# ==============================================================================
def generate_screen4_chat(out_path, fonts):
    W, H = 1100, 720
    img = Image.new("RGB", (W, H), BG_DARK)
    draw = ImageDraw.Draw(img)
    draw_header(draw, W, fonts)

    draw_rounded_rect(draw, [40, 120, 1060, 690], 10, CARD_BG, CARD_BORDER)
    draw.text((65, 140), "💬 Real-Time SSE Token Streaming & Verified Citations", font=fonts["h1"], fill=TEXT_WHITE)

    # Top Control Bar
    draw_rounded_rect(draw, [65, 175, 1035, 215], 6, INPUT_BG, CARD_BORDER)
    draw.text((80, 185), "Top-K Similarity: 4 Chunks", font=fonts["small"], fill=TEXT_MUTED)
    draw.text((270, 185), "Retrieval Mode: Hybrid (Dense Vector + Sparse BM25 + RRF)", font=fonts["small_b"], fill=ACCENT_CYAN)
    draw.text((720, 185), "Latency: 284ms  •  Tokens/sec: 42.1 tok/s", font=fonts["small"], fill=SUCCESS_GREEN)

    # Chat Transcript Area
    # User Bubble
    draw_rounded_rect(draw, [450, 235, 1035, 280], 8, (14, 116, 144))
    draw.text((470, 248), "What are the core technical specifications and scaling limits of our RAG cluster?", font=fonts["body_b"], fill=(255, 255, 255))

    # Assistant Response Bubble
    draw_rounded_rect(draw, [65, 300, 1035, 615], 8, INPUT_BG, (3, 105, 161), 1)
    draw.text((90, 318), "🤖 AI Assistant (Ollama Llama 3.2 via SSE Stream)", font=fonts["body_b"], fill=ACCENT_CYAN)

    bullets = [
        "According to the verified architectural specifications in cloud_architecture_spec.md:",
        "• Concurrency & Queues: Background ingestion queues run on BullMQ with Redis 7 concurrency set to 2.",
        "• Embedding Dimension: Dense semantic representations are generated at 768 dimensions (nomic-embed-text).",
        "• Vector Space: Stored in Qdrant engine with Cosine distance indexing and exact UUID chunk point mapping.",
        "• Lexical Search: In-memory Okapi BM25 engine handles exact term and identifier retrieval.",
        "• Fusion Rank: Reciprocal Rank Fusion (RRF, k=60) merges sparse and dense ranked candidate lists.",
        "• Query Cache: Results are cached in LRU/Redis with sub-50ms roundtrip response times."
    ]
    by = 345
    for b in bullets:
        draw.text((90, by), b, font=fonts["body"], fill=TEXT_WHITE)
        by += 20

    # Expandable Citations Drawer
    draw_rounded_rect(draw, [90, 495, 1010, 595], 6, (20, 29, 47), CARD_BORDER)
    draw.text((105, 505), "▼ Citations & Source Chunks (2 Referenced Documents)", font=fonts["small_b"], fill=ACCENT_CYAN)

    # Citation 1
    draw_rounded_rect(draw, [105, 525, 540, 580], 4, INPUT_BG, CARD_BORDER)
    draw.text((115, 532), "cloud_architecture_spec.md (Chunk #2)", font=fonts["small_b"], fill=TEXT_WHITE)
    draw_rounded_rect(draw, [450, 530, 525, 548], 3, (16, 42, 34))
    draw.text((458, 532), "98% Match", font=fonts["small_b"], fill=SUCCESS_GREEN)
    draw.text((115, 552), "\"Architecture specs: 768 dimensions, cosine similarity...\"", font=fonts["small"], fill=TEXT_MUTED)

    # Citation 2
    draw_rounded_rect(draw, [560, 525, 995, 580], 4, INPUT_BG, CARD_BORDER)
    draw.text((570, 532), "narvex_handbook.md (Chunk #6)", font=fonts["small_b"], fill=TEXT_WHITE)
    draw_rounded_rect(draw, [905, 530, 980, 548], 3, (16, 42, 34))
    draw.text((913, 532), "93% Match", font=fonts["small_b"], fill=SUCCESS_GREEN)
    draw.text((570, 552), "\"Scaling limits: BullMQ worker concurrency and GPU allocation...\"", font=fonts["small"], fill=TEXT_MUTED)

    # Query Input Bar
    draw_rounded_rect(draw, [65, 630, 1035, 675], 6, INPUT_BG, CARD_BORDER)
    draw.text((85, 642), "Type your query here... (Press Enter to stream)", font=fonts["body"], fill=TEXT_MUTED)
    draw_rounded_rect(draw, [950, 636, 1025, 668], 4, ACCENT_BLUE)
    draw.text((968, 644), "Send", font=fonts["body_b"], fill=(255, 255, 255))

    img.save(out_path, "PNG")
    print(f"Generated: {out_path}")

# ==============================================================================
# Screen 5: Bull-Board Queue Monitoring Dashboard
# ==============================================================================
def generate_screen5_bullboard(out_path, fonts):
    W, H = 1200, 720
    img = Image.new("RGB", (W, H), (18, 18, 20))
    draw = ImageDraw.Draw(img)

    # Bull-Board Header
    draw.rectangle([0, 0, W, 64], fill=(24, 24, 27), outline=(39, 39, 42), width=1)
    draw.text((25, 18), "🐮 Bull-Board Dashboard", font=fonts["h1"], fill=(255, 255, 255))
    draw.text((250, 22), "http://localhost:3000/admin/queues", font=fonts["small"], fill=TEXT_MUTED)

    # Redis Connection Badge
    draw_rounded_rect(draw, [1020, 18, 1170, 46], 14, (16, 42, 34), (16, 185, 129))
    draw.text((1035, 24), "● Redis 7 Connected", font=fonts["small_b"], fill=SUCCESS_GREEN)

    # Queue Tabs
    draw_rounded_rect(draw, [25, 80, 200, 115], 6, (39, 39, 42))
    draw.text((45, 90), "📥 ingestion_queue", font=fonts["body_b"], fill=(255, 255, 255))

    draw_rounded_rect(draw, [215, 80, 360, 115], 6, (24, 24, 27), (39, 39, 42))
    draw.text((240, 90), "💬 chat_queue", font=fonts["body_b"], fill=TEXT_MUTED)

    # Metrics Summary Row
    metric_cards = [
        ("LATEST", "Active: 1", (14, 165, 233)),
        ("WAITING", "Waiting: 0", (148, 163, 184)),
        ("COMPLETED", "Completed: 34", SUCCESS_GREEN),
        ("FAILED", "Failed: 0", (148, 163, 184)),
        ("DELAYED", "Delayed: 0", (148, 163, 184)),
        ("PAUSED", "Paused: 0", (148, 163, 184)),
    ]
    mx = 25
    for title, val, color in metric_cards:
        draw_rounded_rect(draw, [mx, 130, mx + 180, 200], 6, (24, 24, 27), (39, 39, 42))
        draw.text((mx + 15, 142), title, font=fonts["small_b"], fill=TEXT_MUTED)
        draw.text((mx + 15, 165), val, font=fonts["h2"], fill=color)
        mx += 195

    # Job Actions Bar
    draw_rounded_rect(draw, [25, 215, 1175, 260], 6, (24, 24, 27), (39, 39, 42))
    draw.text((40, 228), "Showing 4 of 35 Jobs in ingestion_queue", font=fonts["body_b"], fill=TEXT_WHITE)
    draw_rounded_rect(draw, [960, 222, 1055, 252], 4, (39, 39, 42))
    draw.text((975, 229), "Retry Failed", font=fonts["small"], fill=TEXT_MUTED)
    draw_rounded_rect(draw, [1070, 222, 1160, 252], 4, (50, 25, 30))
    draw.text((1082, 229), "Clean Queue", font=fonts["small"], fill=DANGER_RED)

    # Job List Rows
    jobs = [
        ("#job_a179b02", "enterprise_security_2026.pdf", "ACTIVE", (14, 165, 233), "Stage: Indexing Qdrant (85%)", "Started 2.1s ago"),
        ("#job_7f8a9b1c", "narvex_handbook.md", "COMPLETED", SUCCESS_GREEN, "Chunks: 8 • Chars: 4,210 • 420ms", "Finished 2m ago"),
        ("#job_3e11aa9f", "quarterly_financials_2026.pdf", "COMPLETED", SUCCESS_GREEN, "Chunks: 16 • Chars: 12,850 • 1,120ms", "Finished 5m ago"),
        ("#job_09bc8812", "cloud_architecture_spec.md", "COMPLETED", SUCCESS_GREEN, "Chunks: 11 • Chars: 8,920 • 780ms", "Finished 12m ago"),
    ]
    jy = 275
    for jid, file_name, status, status_col, details, timestamp in jobs:
        draw_rounded_rect(draw, [25, jy, 1175, jy + 90], 6, (24, 24, 27), (39, 39, 42))
        draw.text((45, jy + 15), jid, font=fonts["code_b"], fill=ACCENT_CYAN)
        draw.text((180, jy + 15), file_name, font=fonts["body_b"], fill=TEXT_WHITE)
        
        # Status Pill
        draw_rounded_rect(draw, [550, jy + 12, 650, jy + 36], 4, (16, 32, 28) if status == "COMPLETED" else (16, 38, 54))
        draw.text((565, jy + 16), status, font=fonts["small_b"], fill=status_col)

        # Progress / Summary
        draw.text((45, jy + 50), details, font=fonts["body"], fill=TEXT_MUTED)
        draw.text((980, jy + 50), timestamp, font=fonts["small"], fill=TEXT_MUTED)

        jy += 105

    img.save(out_path, "PNG")
    print(f"Generated: {out_path}")

# ==============================================================================
# Screen 6: System Health & Diagnostics
# ==============================================================================
def generate_screen6_health(out_path, fonts):
    W, H = 1000, 580
    img = Image.new("RGB", (W, H), BG_DARK)
    draw = ImageDraw.Draw(img)
    draw_header(draw, W, fonts)

    draw_rounded_rect(draw, [40, 120, 960, 550], 10, CARD_BG, CARD_BORDER)
    draw.text((65, 140), "🩺 Enterprise System Health & Diagnostics Probes", font=fonts["h1"], fill=TEXT_WHITE)

    # 4 Service Cards
    services = [
        ("MongoDB 7.0 Persistence", "Status: Connected", "URI: mongodb://127.0.0.1:27017/rag_db\nSchemas: UserModel, DocumentModel\nResilience: Fallback JSON active if offline", SUCCESS_GREEN),
        ("Qdrant Vector Engine", "Status: Active & Ready", "Endpoint: http://127.0.0.1:6333\nCollection: rag_documents (768-dim)\nDistance: Cosine Similarity", SUCCESS_GREEN),
        ("Redis 7 & BullMQ", "Status: Connected", "Host: 127.0.0.1:6379\nQueues: ingestion_queue, chat_queue\nPub/Sub: Streaming tokens relay", SUCCESS_GREEN),
        ("Ollama Local LLM Daemon", "Status: Running", "Base URL: http://127.0.0.1:11434\nChat: llama3.2 (3B params)\nEmbeddings: nomic-embed-text", SUCCESS_GREEN),
    ]

    coords = [(65, 185), (510, 185), (65, 335), (510, 335)]
    for (name, status, desc, color), (cx, cy) in zip(services, coords):
        draw_rounded_rect(draw, [cx, cy, cx + 425, cy + 130], 8, INPUT_BG, CARD_BORDER)
        draw.text((cx + 15, cy + 12), name, font=fonts["h2"], fill=TEXT_WHITE)
        draw_rounded_rect(draw, [cx + 310, cy + 12, cx + 410, cy + 32], 4, (16, 42, 34))
        draw.text((cx + 320, cy + 15), "Healthy", font=fonts["small_b"], fill=color)

        draw.text((cx + 15, cy + 38), status, font=fonts["small_b"], fill=color)
        
        dy = cy + 58
        for line in desc.split("\n"):
            draw.text((cx + 15, dy), line, font=fonts["small"], fill=TEXT_MUTED)
            dy += 16

    # API Probes note
    draw_rounded_rect(draw, [65, 485, 935, 530], 6, (20, 29, 47), ACCENT_BLUE, 1)
    draw.text((80, 495), "💡 Kubernetes & Docker Probes:", font=fonts["small_b"], fill=ACCENT_CYAN)
    draw.text((80, 510), "Liveness Probe: GET /health (returns 200)   •   Readiness Diagnostics: GET /api/status", font=fonts["small"], fill=TEXT_WHITE)

    img.save(out_path, "PNG")
    print(f"Generated: {out_path}")

def main():
    fonts = get_fonts()
    os.makedirs("docs/images", exist_ok=True)
    generate_screen1_dashboard("docs/images/01_main_studio_dashboard.png", fonts)
    generate_screen2_auth("docs/images/02_auth_modal.png", fonts)
    generate_screen3_ingestion("docs/images/03_document_ingestion_and_library.png", fonts)
    generate_screen4_chat("docs/images/04_streaming_chat_and_citations.png", fonts)
    generate_screen5_bullboard("docs/images/05_bullboard_queues_dashboard.png", fonts)
    generate_screen6_health("docs/images/06_system_health_diagnostics.png", fonts)

if __name__ == "__main__":
    main()
