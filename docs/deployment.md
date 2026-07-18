# Deployment readiness

## Local (complete in Phase 1)

- Docker Compose Postgres definition
- Prisma migration
- Next.js build
- Offline importers

## Hosted (blocked on credentials)

### ACTION REQUIRED FROM YOU

**Service:** Neon  
**Needed:** PostgreSQL connection strings  
**Where to find it:** Neon project dashboard → Connection Details  
**Environment variables:** `DATABASE_URL` (pooled), `DIRECT_URL` (direct)  
**Why it is needed:** Prisma migrations and application database access  
**What I will do after you provide it:** configure env, run migration against Neon, verify connectivity

### ACTION REQUIRED FROM YOU

**Service:** Vercel  
**Needed:** Project linked to this repository + env vars set  
**Environment variables:** `DATABASE_URL`, `DIRECT_URL`, `NEXT_PUBLIC_APP_URL`  
**Why it is needed:** Host the Next.js app  
**What I will do after you provide access:** verify build settings and document the deploy URL after a successful deploy

Do not treat deployment as complete until Neon + Vercel are configured and verified.
