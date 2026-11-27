# Narvex Technologies - Internal Operations & Technical Handbook

## 1. Company Overview
Narvex Technologies is an AI infrastructure company founded in 2024. Our mission is to build resilient, distributed retrieval engines and agentic workflows for mission-critical enterprise workloads.

## 2. Infrastructure & Compute Architecture
- **Primary Cloud Regions**: US-East (Virginia) and EU-Central (Frankfurt).
- **Core Vector Database Clusters**:
  - We run high-throughput vector indexing utilizing LanceDB for local node caching and Qdrant distributed clusters for multi-tenant customer search.
  - Embedding dimensionality is standardized on 768 dimensions (compatible with Google text-embedding-004 and Ollama nomic-embed-text).
- **GPU Cluster Specifications**:
  - 64x NVIDIA H100 SXM5 nodes with 80GB VRAM each.
  - InfiniBand interconnect running at 3.2 Tbps per node.
  - Storage: NVMe-over-Fabrics cluster with 4 PB capacity and 120 GB/s read throughput.

## 3. Financial Performance (Fiscal Year 2025)
- **Q1 Revenue**: $4.2M (driven by enterprise pilots).
- **Q2 Revenue**: $7.8M (expansion into automated RAG search APIs).
- **Q3 Revenue**: $12.5M with an operating margin of 34%.
- **Q4 Revenue**: $18.1M with annual ARR surpassing $42.6M.
- **R&D Investment**: 42% of total expenditure was allocated directly to model fine-tuning and retrieval optimization.

## 4. Human Resources & Workplace Policies
- **Remote Work Policy**: Narvex operates on a flexible remote-first model. Employees may work from any location within +/- 4 time zones of their designated hub.
- **Paid Time Off (PTO)**:
  - 25 days of paid annual vacation.
  - 12 designated company holidays.
  - Unlimited sick leave with no doctor note required for absences under 4 consecutive business days.
- **Learning & Conference Budget**:
  - Every engineering team member receives an annual educational stipend of $3,500 for attending AI/ML conferences, technical certifications, or purchasing books.

## 5. Security & Compliance Protocols
- **Data Retention**: Customer raw queries are cached for a maximum of 7 days before automated cryptographically-verified purging.
- **Encryption**: AES-256 for data at rest across all vector indexes; TLS 1.3 enforced for all API ingress and egress traffic.
- **Authentication**: Zero Trust Network Access (ZTNA) with hardware-backed MFA keys (FIDO2/WebAuthn) mandatory for all developer console access.
