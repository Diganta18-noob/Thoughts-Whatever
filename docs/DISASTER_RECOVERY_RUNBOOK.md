# Disaster Recovery Runbook

This guide covers emergency restoration procedures for complete disaster recovery scenarios (e.g. host corruption, total data loss, database failure).

## Target RTO
- **Recovery Time Objective (RTO)**: Under **1 Hour**

---

## Step-by-Step System Reconstruction

### Step 1: Environment Setup
1. Clone repository to fresh server:
   ```bash
   git clone <repo-url> thoughts-whatever
   cd thoughts-whatever
   ```
2. Install dependencies:
   ```bash
   npm ci
   ```
3. Configure Environment Variables in `.env` (see [[ENVIRONMENT_CONFIG|Complete Environment Configuration Guide]]):
   ```env
   # Database (Supabase pooler for runtime, direct port 5432 for migrations)
   DATABASE_URL="postgresql://postgres.[ref]:[pass]@aws-0-[region].pooler.supabase.com:6543/postgres?pgbouncer=true&connection_limit=5&pool_timeout=30&connect_timeout=15"
   DIRECT_URL="postgresql://postgres.[ref]:[pass]@aws-0-[region].pooler.supabase.com:5432/postgres?sslmode=require&connect_timeout=15"

   # Admin Auth & Site
   AUTH_SECRET="<your-auth-secret>"
   NEXT_PUBLIC_SITE_URL="https://thoughtswhatever.in"
   NEXT_PUBLIC_SITE_NAME="Thoughts Whatever"

   # Cloudinary CDN
   CLOUDINARY_CLOUD_NAME="<cloud-name>"
   CLOUDINARY_API_KEY="<api-key>"
   CLOUDINARY_API_SECRET="<api-secret>"

   # AI, Speech & Documentation
   OPENROUTER_API_KEY="<openrouter-api-key>"
   GROQ_API_KEY="<groq-api-key>"
   OPENAI_API_KEY="<openai-api-key>"

   # Cloudflare R2 Backups
   R2_ACCOUNT_ID="<r2-account-id>"
   R2_ACCESS_KEY_ID="<r2-key-id>"
   R2_SECRET_ACCESS_KEY="<r2-secret-key>"
   R2_BACKUP_BUCKET_NAME="thoughts-whatever-backups"

   # Email Notifications
   SMTP_HOST="smtp.gmail.com"
   SMTP_PORT="587"
   SMTP_USER="<user@gmail.com>"
   SMTP_PASSWORD="<gmail-app-password>"
   NOTIFICATION_EMAIL_TO="<admin-email>"

   # Analytics
   NEXT_PUBLIC_POSTHOG_KEY="<posthog-key>"
   NEXT_PUBLIC_POSTHOG_HOST="https://us.i.posthog.com"
   ```

### Step 2: Database Migration
Initialize PostgreSQL schema:
```bash
npx prisma db push
```

### Step 3: Download & Restore Latest Backup
1. Retrieve latest backup folder from Cloudflare R2 bucket or local archive:
   ```bash
   # Place in /backups directory
   /backups/backup_YYYY-MM-DD_HH-mm-ss/
   ```
2. Execute CLI restoration script:
   ```bash
   npx tsx scripts/restore-backup.ts backup_YYYY-MM-DD_HH-mm-ss full
   ```

### Step 4: Verification
1. Verify database content:
   ```bash
   npm run db:check
   ```
2. Start application dev/prod server:
   ```bash
   npm run build && npm run start
   ```
3. Access `/admin/system` to verify System Health status.
