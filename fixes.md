# Security Audit Report & Fixes Plan - ActiveReader

This document outlines the findings of a security audit performed on the ActiveReader project and provides a plan for addressing identified vulnerabilities.

## 1. Findings Summary

| ID | Severity | Category | Description |
|:---|:---:|:---|:---|
| **SEC-001** | High | Secret Management | Hardcoded Supabase URL and Anon Key in source code fallback values. |
| **SEC-002** | High | Broken Access Control | API Routes (`/api/tts`, `/api/recap`) lack authentication checks. |
| **SEC-003** | Medium | Information Exposure | Detailed error objects are logged to the console, potentially leaking metadata. |
| **SEC-004** | Medium | Rate Limiting | Publicly accessible API routes lack rate limiting, risking quota exhaustion. |
| **SEC-005** | Low | Dependencies | Using `latest` for `@supabase/supabase-js` can lead to unpredictable breaks. |
| **SEC-006** | Low | Client-Side Logic | Dependence on client-provided `userId` for database operations (requires RLS verification). |

---

## 2. Detailed Findings & Recommended Fixes

### [SEC-001] Hardcoded Supabase Credentials
**Files:**
- `lib/supabase/client.ts`
- `lib/supabase/server.ts`
- `lib/supabase/proxy.ts`

**Issue:** The code uses hardcoded strings as fallbacks for `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY`. 
**Fix:** Remove fallback strings. If environment variables are missing, the application should fail gracefully or log a configuration error in development.
```typescript
// Before
getEnv("NEXT_PUBLIC_SUPABASE_URL", "https://vbdgplkcupxjkttlykwq.supabase.co")
// After
const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
if (!url) throw new Error("Missing NEXT_PUBLIC_SUPABASE_URL");
```

### [SEC-002] Unauthenticated API Routes
**Files:**
- `app/api/tts/route.ts`
- `app/api/recap/route.ts`

**Issue:** These routes perform expensive/quota-limited operations (ElevenLabs TTS, OpenRouter AI) but do not check if the requester is a logged-in user.
**Fix:** Use Supabase `getUser()` in the API route to verify the session before processing the request.
```typescript
const supabase = await createClient()
const { data: { user } } = await supabase.auth.getUser()
if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 01 })
```

### [SEC-003] Missing Rate Limiting
**Issue:** Public (or even authenticated) endpoints can be spammed, leading to high costs or service denial.
**Fix:** Implement a rate-limiting middleware (e.g., using Upstash Redis or a simple memory-based limit for low-traffic scenarios).

### [SEC-004] Client-Side `userId` Usage
**File:** `components/library-view.tsx`
**Issue:** Pass `userId` as a prop and use it in `.insert({ user_id: userId })`.
**Fix:** Ensure Supabase Row Level Security (RLS) is enabled and uses `auth.uid()` to enforce ownership, rather than trusting the `user_id` sent from the client.

### [SEC-005] Information Leakage in Logs
**Issue:** `console.error("Upload error details:", JSON.stringify(err, ...))` might expose internal database structure or auth tokens in logs.
**Fix:** Sanitize error logs before printing. Avoid logging full error objects to the client console in production.

---

## 3. Immediate Action Plan

1. **Phase 1 (Immediate):** Fix SEC-001 (Hardcoded secrets) and SEC-002 (API Auth).
2. **Phase 2 (Configuration):** Verify RLS policies on Supabase for the `books` and `notes` tables.
3. **Phase 3 (Optimization):** Add size limits for TTS requests and implement basic rate limiting.
