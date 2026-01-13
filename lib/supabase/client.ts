import { createBrowserClient } from "@supabase/ssr"

let client: ReturnType<typeof createBrowserClient> | null = null

function getEnv(name: string, fallback: string) {
  const val = process.env[name]
  if (!val || val === "undefined" || val === "null" || val === "") return fallback
  return val
}

export function createClient() {
  if (client) return client

  client = createBrowserClient(
    getEnv("NEXT_PUBLIC_SUPABASE_URL", "https://vbdgplkcupxjkttlykwq.supabase.co"),
    getEnv("NEXT_PUBLIC_SUPABASE_ANON_KEY", "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InZiZGdwbGtjdXB4amt0dGx5a3dxIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NjgwNDI2NzgsImV4cCI6MjA4MzYxODY3OH0.gcSPvjwIWTTg91RqmLZ_rTh-J7Nk0Alpmr4pHkAiAf8")
  )
  return client
}
