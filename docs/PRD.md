# Product Requirements Document (PRD) - tany.ai

**Version:** 1.3.0
**Product Owner:** Noah (noahis.me / noahisme)
**Date:** August 12, 2026

---

## 1. Executive Summary
tany.ai is an AI-powered personal representative platform designed to act as an intelligent, 24/7 conversational interface for potential clients and collaborators. By leveraging a comprehensive knowledge base built from the owner's personal data (profile, skills, services, projects, and external articles), the platform provides accurate, context-aware responses. It bridges the gap between static portfolio sites and human interaction, offering immediate value to visitors while providing the owner with actionable analytics and a seamless content management experience.

## 2. Problem Statement
Traditional personal portfolios and professional websites are static. Visitors must actively search through pages to find specific information about an individual's skills, past projects, or service offerings. This friction can lead to drop-offs, missed lead conversions, and redundant introductory emails. There is a need for a dynamic, interactive representative that can instantly answer specific questions, mimic the owner's professional tone, and efficiently qualify leads before direct human contact is required.

## 3. Product Vision
To redefine personal branding and professional networking by providing an autonomous, highly personalized AI representative that accurately reflects Noah’s expertise, voice, and professional offerings, ultimately driving higher quality engagements and streamlined lead generation.

## 4. User Personas

**Primary Persona: The Potential Client / Visitor**
- **Demographics:** Startup founders, recruiters, technical managers, or potential collaborators.
- **Goals:** Understand Noah's technical capabilities, view relevant past projects, inquire about service availability, and determine if Noah is the right fit for their needs.
- **Pain Points:** Lack of time to read through a dense portfolio, specific questions not answered in standard FAQs.

**Secondary Persona: The Admin (Noah)**
- **Demographics:** Software Engineer / Solopreneur.
- **Goals:** Keep the AI’s knowledge base up to date with minimal effort, monitor visitor engagement, track AI performance and lead conversions, and maintain a secure platform.
- **Pain Points:** Time-consuming manual portfolio updates, lack of visibility into what visitors actually care about.

---

## 5. Core Features

### 5.1 Public AI Chat Assistant
- **GPT-Style Interface:** A conversational UI allowing users to ask natural language questions.
- **Grounded Knowledge:** Responses are strictly bounded by the ingested knowledge base (services, projects, skills).
- **Tone Personalization:** The AI mimics Noah's professional tone.

### 5.2 Admin CMS Panel
- **Comprehensive CRUD:** Manage Profile, Skills, Services, and Projects.
- **UI Enhancements:** Drag-and-drop reordering, toggle visibility (draft/published states), and featured flags.
- **Media Management:** Direct image uploads to Supabase or S3.

### 5.3 AI Personalization with Semantic Memory
- **Vector Storage:** Utilizes `pgvector` for storing knowledge embeddings.
- **Embedding Model:** Powered by OpenAI `text-embedding-3-large`.
- **Personality Control:** Admin-configurable weight slider (0.0 to 1.0) to adjust the strictness vs. creative tone of the AI responses.

### 5.4 External Content Ingestion
- **Automated Synchronization:** Syncs portfolio content and blog posts from `noahis.me`.
- **Scheduling:** Runs via GitHub Actions cron job daily at 3:00 AM.
- **Polite Scraping:** Respects `robots.txt`, and utilizes `ETag` and `Last-Modified` headers to prevent redundant processing.

### 5.5 Real-time Analytics Dashboard
- **Metrics Tracking:** Logs chat events, API latency, LLM provider success rates, and lead conversion events.
- **Visualizations:** Interactive charts powered by Recharts.
- **Data Lifecycle:** Configurable data retention policy (default set to 90 days).

### 5.6 Secure Authentication & Access Control
- **Auth Flow:** JWT-based access and refresh tokens using HttpOnly cookies.
- **Architecture:** Backend-for-Frontend (BFF) pattern for enhanced security.
- **Authorization:** Role-based guard to secure the Admin CMS.

### 5.7 Object Storage Integration
- **Providers:** Configured for Supabase Storage or Amazon S3.
- **Security:** Enforces MIME type validation and strict SVG sanitization to prevent XSS.

---

## 6. Non-functional Requirements

### 6.1 Performance
- **Chat Latency:** The AI chat endpoint must return the first token (streaming) within 800ms at the 95th percentile.
- **Frontend Load Time:** The public chat interface must achieve a Largest Contentful Paint (LCP) of under 2.5 seconds.
- **Ingestion Efficiency:** The daily content ingestion job must complete in under 5 minutes to minimize database load.

### 6.2 Security
- **Rate Limiting:** Implement strict rate limits on login attempts, chat endpoint queries (e.g., 20 msgs/min per IP), and file uploads to prevent abuse.
- **Data Protection:** No PII of the visitors is permanently stored without consent; chat logs are scrubbed of sensitive user data if applicable.
- **API Security:** All backend endpoints (Go/Gin) must be secured behind HTTPS, with CORS configured strictly to the Vercel frontend domains.

### 6.3 Scalability
- **Infrastructure:** The Next.js 16 frontend on Vercel scales automatically globally. The Go/Gin backend on Leapcell must support auto-scaling up to 10 concurrent instances during traffic spikes.
- **Database:** PostgreSQL with pgvector must be properly indexed on the embedding columns using HNSW or IVFFlat to maintain sub-100ms vector similarity search times as the knowledge base grows.

---

## 7. Success Metrics
- **Engagement:** Average session duration and number of chat turns per user visit (> 4 turns).
- **Accuracy:** Less than 2% hallucination rate (measured via admin review of chat logs).
- **Lead Conversion:** 5% increase in high-quality inquiries or meeting bookings initiated through the chat interface.
- **System Reliability:** 99.9% uptime for both the chat interface and the backend API.
- **Operational Efficiency:** Admin spends less than 30 minutes per month managing content due to automated ingestion.

---

## 8. Out of Scope (for v1.3.0)
- Multi-tenant architecture (supporting users other than Noah).
- Voice input/output capabilities.
- Native mobile applications (iOS/Android).
- Direct payment processing or contract generation via the chat interface.

---

## 9. Dependencies
- **External APIs:** OpenAI API (for LLM generation and text-embedding-3-large).
- **Infrastructure:** Vercel (Frontend Next.js 16 hosting), Leapcell (Backend Go/Gin hosting), Supabase/S3 (Object Storage).
- **Database:** PostgreSQL instance with `pgvector` extension installed.
- **Automation:** GitHub Actions for scheduled content ingestion.

---

## 10. Risks
- **LLM Hallucinations:** Despite grounding, the AI may misrepresent services or provide inaccurate information. *Mitigation: Strict system prompts, low temperature settings, and semantic memory weighting.*
- **OpenAI API Outages:** Dependency on a single LLM provider could cause chat downtime. *Mitigation: Implement graceful error handling on the frontend notifying users of the outage.*
- **Ingestion Failures:** Changes to the DOM structure of `noahis.me` could break the web scraper. *Mitigation: Robust error logging in GitHub Actions and alerting the admin upon job failure.*
- **Abuse of Chat Endpoint:** Malicious actors could spam the chat, driving up API costs. *Mitigation: Aggressive IP-based rate limiting and potential CAPTCHA implementation if abuse is detected.*
