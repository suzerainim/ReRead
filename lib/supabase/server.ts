import { createServerClient } from "@supabase/ssr"
import { cookies } from "next/headers"

function getEnv(name: string, fallback: string) {
  const val = process.env[name]
  if (!val || val === "undefined" || val === "null" || val === "") return fallback
  return val
}

export async function createClient() {
  const cookieStore = await cookies()

  return createServerClient(
    getEnv("NEXT_PUBLIC_SUPABASE_URL", "https://vbdgplkcupxjkttlykwq.supabase.co"),
    getEnv("NEXT_PUBLIC_SUPABASE_ANON_KEY", "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InZiZGdwbGtjdXB4amt0dGx5a3dxIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NjgwNDI2NzgsImV4cCI6MjA4MzYxODY3OH0.gcSPvjwIWTTg91RqmLZ_rTh-J7Nk0Alpmr4pHkAiAf8"),
    {
      cookies: {
        getAll() {
          return cookieStore.getAll()
        },
        setAll(cookiesToSet) {
          try {
            cookiesToSet.forEach(({ name, value, options }) => cookieStore.set(name, value, options))
          } catch {
            // Server Component
          }
        },
      },
    })
}
