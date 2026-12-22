---
title: "Environment & Infrastructure Configuration Guide"
created: 2026-10-01
tags:
  - operations
  - infrastructure
  - environment
  - config
  - obsidian
---

# ⚙️ Environment & Infrastructure Configuration Guide

This document is the single source of truth for all environment variables, third-party integrations, and cloud infrastructure powering **Thoughts Whatever**.

---

## 🗺️ Architectural Ecosystem Overview

```mermaid
graph TD
    App["🚀 Thoughts Whatever (Next.js 16)"]

    subgraph Data & Storage
        DB["🐘 PostgreSQL (Supabase Pooler :6543)"]
        DirectDB["🔌 Direct Postgres (Supabase :5432)"]
        R2["☁️ Cloudflare R2 (Encrypted Backups)"]
        Cloudinary["🖼️ Cloudinary CDN (Media Library & Audio)"]
    end

    subgraph AI & Transcription
        OpenRouter["🤖 OpenRouter (GPT-4o Mini / Doc AI)"]
        Groq["⚡ Groq (Whisper Large v3)"]
        OpenAI["🧠 OpenAI (Whisper / GPT Fallback)"]
    end

    subgraph Operations & Monitoring
        PostHog["📈 PostHog Analytics (/ingest Proxy)"]
        SMTP["✉️ Gmail SMTP (Transactional Alerts)"]
    end

    App --> DB
    App --> DirectDB
    App --> R2
    App --> Cloudinary
    App --> OpenRouter
    App --> Groq
    App --> OpenAI
    App --> PostHog
    App --> SMTP
```

---

## 📋 Complete Variable Reference

### 1. 🗄️ Database & Connection Pooling

| Variable | Description | Example / Recommended Format | Notes |
| :--- | :--- | :--- | :--- |
| `DATABASE_URL` | Runtime pooled database connection string | `postgresql://postgres.[ref]:[pass]@aws-0-[region].pooler.supabase.com:6543/postgres?pgbouncer=true&connection_limit=5&pool_timeout=30&connect_timeout=15` | Connects via PgBouncer (Port `6543`). Used by Prisma Client for all application queries. |
| `DIRECT_URL` | Direct unpooled database connection string | `postgresql://postgres.[ref]:[pass]@aws-0-[region].pooler.supabase.com:5432/postgres?sslmode=require&connect_timeout=15` | Connects directly to PostgreSQL (Port `5432`). Required by Prisma for migrations, introspections, and `prisma db push`. |

> [!IMPORTANT]
> Always verify database connectivity after credential changes:
> ```bash
> npm run db:check
> ```

---

### 2. 🔐 Authentication & Session Security

| Variable | Description | Notes |
| :--- | :--- | :--- |
| `AUTH_SECRET` | Secret key used to sign and verify HMAC admin session cookies. | Generate a high-entropy string: `openssl rand -base64 48`. Must match between builds. |

- **Admin Account Creation**:
  ```bash
  npm run admin:hash -- you@example.com "your password" "আপনার নাম"
  ```

---

### 3. 🌐 Site & Public Branding

| Variable | Default Value | Description |
| :--- | :--- | :--- |
| `NEXT_PUBLIC_SITE_URL` | `https://thoughtswhatever.in` | Canonical base URL used for OpenGraph, Twitter cards, sitemaps, and RSS feeds. |
| `NEXT_PUBLIC_SITE_NAME` | `Thoughts Whatever` | Site brand name displayed across metadata and page titles. |
| `NEXT_PUBLIC_INSTAGRAM` | `https://www.instagram.com/thoughts.whatever_/` | Social profile destination. |

---

### 4. 🖼️ Cloudinary (Media Asset CDN & Transcoding)

| Variable | Description |
| :--- | :--- |
| `CLOUDINARY_CLOUD_NAME` | Cloudinary account cloud identifier (`dpn5pbrml`). |
| `CLOUDINARY_API_KEY` | Public API access key. |
| `CLOUDINARY_API_SECRET` | Secret API signing key used for signed uploads and direct media management. |

- Used for image storage (portrait & landscape thumbnails), waveform visualization, and audio streaming.
- Admin upload flows request signed tokens via `/api/admin/media/upload-signature` avoiding base64 database bloat.

---

### 5. 🤖 AI, Transcription & Documentation Engine

| Variable | Provider | Purpose |
| :--- | :--- | :--- |
| `OPENROUTER_API_KEY` | [OpenRouter](https://openrouter.ai) | Powers `scripts/docs-ai.ts` using `openai/gpt-4o-mini` for literary analysis, entity extraction, and Obsidian series doc generation. Also acts as fallback for transcription. |
| `GROQ_API_KEY` | [GroqCloud](https://console.groq.com) | Ultra-fast speech-to-text via `whisper-large-v3` with segment and word timestamps for Bengali audio. |
| `OPENAI_API_KEY` | [OpenAI](https://platform.openai.com) | Whisper and GPT fallback provider. |

#### Series Documentation Generation
When `OPENROUTER_API_KEY` is present, you can generate comprehensive series Markdown documentation for Obsidian:
```bash
# Generate docs for all series
npm run docs:generate

# Generate for a specific series
npm run docs:generate -- "মেঘনাদবধ কাব্য"
```

---

### 6. ☁️ Cloudflare R2 Backups

| Variable | Description | Notes |
| :--- | :--- | :--- |
| `R2_ACCOUNT_ID` | Cloudflare Account ID | Found in Cloudflare Dashboard -> R2. |
| `R2_ACCESS_KEY_ID` | S3-compatible R2 API Token Key | Generated with Object Read & Write permissions. |
| `R2_SECRET_ACCESS_KEY` | S3-compatible R2 API Token Secret | Secret token for S3 client authorization. |
| `R2_BACKUP_BUCKET_NAME` | Bucket name (`thoughts-whatever-backups`) | Bucket configured for automated snapshots. |

- Backups are generated daily at 3:30 AM IST (after 3:00 AM Maintenance).
- Snapshot contents: `database.json.gz`, `media-manifest.json`, `content.tar.gz`, `manifest.json` (SHA-256 verified).
- See [[BACKUP_RECOVERY|Backup & Recovery Guide]] and [[DISASTER_RECOVERY_RUNBOOK|Disaster Recovery Playbook]].

---

### 7. ✉️ SMTP Email Notifications

| Variable | Default / Value | Description |
| :--- | :--- | :--- |
| `SMTP_HOST` | `smtp.gmail.com` | SMTP relay server. |
| `SMTP_PORT` | `587` | TLS port. |
| `SMTP_USER` | `thoughts.whatever26@gmail.com` | Sender account username. |
| `SMTP_PASSWORD` | App Password (16 characters) | Gmail 2-Factor App Password (never personal account password). |
| `NOTIFICATION_EMAIL_TO` | Comma-separated emails | Notification recipients for backup reports and security incidents. |

---

### 8. 📈 PostHog Analytics

| Variable | Value | Description |
| :--- | :--- | :--- |
| `NEXT_PUBLIC_POSTHOG_KEY` | `phc_...` | Public client token for telemetry. |
| `NEXT_PUBLIC_POSTHOG_HOST` | `https://us.i.posthog.com` | PostHog ingestion host (reverse proxied via `/ingest` in `next.config.js`). |

- Detailed documentation available at [[posthog|PostHog Integration Guide]].

---

### 9. 🛠️ System Maintenance & Prompt History Tracking

| Variable | Default Value | Description |
| :--- | :--- | :--- |
| `MAINTENANCE_TIMEZONE` | `Asia/Kolkata` | Timezone for daily 3:00 AM maintenance jobs. |
| `LOG_RETENTION_DAYS` | `90` | Days to preserve application logs and audit records. |
| `MIN_DISK_SPACE_PERCENT` | `20` | Minimum free disk space threshold before fail-safe halt. |
| `PROMPT_API_KEY` | Token string | Universal prompt sync key for external agent integration. |
| `CRON_SECRET` | Secret token | Required Bearer token for triggering `/api/cron/automation`. |

---

## 🔒 Security Best Practices

1. **Keep `.env` Local Only**: `.env` is strictly gitignored. Never push real keys, connection strings, or App Passwords to git repositories.
2. **Keep `.env.example` Synchronized**: Whenever adding a new variable, add the placeholder to `.env.example`.
3. **Production Deployment (Vercel)**: Copy all variables into Vercel Project Settings -> Environment Variables.
4. **Regular Rotation**: Rotate `AUTH_SECRET` and API keys periodically.

---

*Related notes:*
- [[00_HOME_DASHBOARD|Master Dashboard (MOC)]]
- [[DISASTER_RECOVERY_RUNBOOK|Disaster Recovery Runbook]]
- [[BACKUP_RECOVERY|Backup & Recovery]]
- [[SYSTEM_MAINTENANCE|System Maintenance]]
- [[OBSIDIAN_GUIDE|Obsidian Manual]]
