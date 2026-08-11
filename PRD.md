# Product Requirements Document: tany.ai

## 1. Vision & Purpose
tany.ai is a personalized AI chat assistant platform that leverages the owner's data (profile, skills, services, projects) as a dynamic knowledge base. Its primary purpose is to intelligently and contextually answer inquiries from potential clients, effectively serving as an interactive, conversational portfolio.

## 2. Problem Statement
Freelancers, consultants, and independent professionals traditionally rely on static portfolio websites to present their services. These static pages force potential clients to hunt for specific information such as pricing, relevant skills, and past project details. tany.ai solves this by providing a grounded, conversational AI interface that can instantly and accurately answer client questions using the owner's real database-backed information, removing friction from the client discovery process.

## 3. Target Users & Personas
- **Primary User (Admin):** The site owner (freelancer/consultant) who manages their professional portfolio content, configures AI persona instructions, and reviews analytics.
- **Secondary User (Client):** Potential clients visiting the platform to interact with the AI assistant, learn about the owner's services, assess their skills, and determine fit for potential projects.

## 4. Core Value Proposition
- **Conversational Portfolio:** Transforms static portfolios into interactive, intelligent conversations that engage clients immediately.
- **Data Grounding:** AI responses are strictly grounded in real, managed data (database and synchronized external content), significantly reducing hallucinations.
- **Actionable Insights:** Provides the owner with analytics on client inquiries, chat sessions, and lead generation.
- **Automated Sync:** Keeps information up-to-date by seamlessly synchronizing content from external sites (e.g., noahis.me).

## 5. Feature Requirements

### 5.1 Admin CRUD Panel
- Comprehensive dashboard for managing profile details, skills, services, and projects.
- Support for drag-and-drop reordering of portfolio items.
- Ability to toggle items as active or featured.

### 5.2 Dynamic Knowledge Base Chat
- AI chat endpoint that dynamically assembles grounded prompts based on current database content.
- Maintenance of conversation history for contextual follow-ups.
- Implementation of ETag caching to optimize repeated queries and reduce latency.
- Supported AI Providers: Google Gemini, Leapcell, Mock (for testing).

### 5.3 External Portfolio Integration
- Synchronization of content from external websites (e.g., noahis.me).
- Sitemap crawling functionality to discover new content.
- Scheduled workflows (via GitHub Actions) to automate updates.

### 5.4 AI Personalization & Semantic Memory
- Utilization of pgvector for storing embeddings and enabling semantic search across the knowledge base.
- Integration with OpenAI for high-dimensional text embeddings (`text-embedding-3-large`, 1536 dimensions).
- Personalized prompt augmentation to match the owner's specific tone and persona instructions.

### 5.5 Analytics Dashboard
- Real-time analytics tracking daily summaries and chat sessions.
- Event tracking and lead capture capabilities directly from the chat interface.

### 5.6 Storage & Media
- Integration with Supabase/S3 for storing media such as avatars and project images.
- Strict MIME type validation and SVG sanitization for secure file handling.

### 5.7 Auth & Security
- Secure authentication using JWT (access and refresh tokens).
- Role-based guards protecting admin routes and sensitive data.
- Implementation of rate limiting and strict Content Security Policy (CSP) headers to prevent abuse.

### 5.8 Background Jobs
- Asynchronous processing for reindexing search data.
- Background jobs for external data synchronization with real-time status tracking.

## 6. Non-Functional Requirements
- **Performance:** Optimized database queries and ETag caching to ensure low-latency chat responses. The frontend should feel snappy and responsive.
- **Security:** Robust JWT authentication, role-based access control, API rate limiting, and proper MIME validation/SVG sanitization to prevent XSS and other injection attacks.
- **Scalability:** Built as a monorepo utilizing a Go backend (Gin framework) and Next.js frontend (App Router), capable of handling concurrent chat sessions and asynchronous background jobs efficiently.

## 7. Success Metrics
- **Engagement:** Average session duration and number of chat messages per visitor.
- **Lead Conversion:** Number of leads captured or direct inquiries initiated through the chat interface.
- **System Performance:** Chat response latency and uptime of background synchronization jobs.
- **Admin Usage:** Frequency of database updates and analytics reviews by the admin.

## 8. Current Status & Version History
**Current Version:** v1.3.0 (with personalization features)

- **v1.0.0:** Base CRUD operations, chat interface, JWT authentication, and CI pipeline setup.
- **v1.1.0:** External integrations (noahis.me), prompt builder enhanced with external context.
- **v1.2.0:** Implementation of analytics dashboard, event tracking, and data retention policies.
- **v1.3.0:** AI personalization, integration of pgvector for semantic embeddings, and customizable persona instructions.

## 9. Future Considerations
- Expanding multi-tenant support for multiple freelancers on a single instance.
- Integration with calendar APIs for automated meeting scheduling via the chat interface.
- Advanced analytics with AI-driven insights on client trends and common inquiries.
- Expanding supported LLM providers for greater flexibility and cost optimization.
