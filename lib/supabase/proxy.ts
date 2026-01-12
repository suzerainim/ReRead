import { createServerClient } from "@supabase/ssr"
import { NextResponse, type NextRequest } from "next/server"

function getEnv(name: string, fallback: string) {
  const val = process.env[name]
  if (!val || val === "undefined" || val === "null" || val === "") return fallback
  return val
}

export async function updateSession(request: NextRequest) {
  let supabaseResponse = NextResponse.next({ request })

  const supabase = createServerClient(
    getEnv("NEXT_PUBLIC_SUPABASE_URL", "https://vbdgplkcupxjkttlykwq.supabase.co"),
    getEnv("NEXT_PUBLIC_SUPABASE_ANON_KEY", "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InZiZGdwbGtjdXB4amt0dGx5a3dxIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NjgwNDI2NzgsImV4cCI6MjA4MzYxODY3OH0.gcSPvjwIWTTg91RqmLZ_rTh-J7Nk0Alpmr4pHkAiAf8"),
    {
      cookies: {
        getAll() {
          return request.cookies.getAll()
        },
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value))
          supabaseResponse = NextResponse.next({ request })
          cookiesToSet.forEach(({ name, value, options }) => supabaseResponse.cookies.set(name, value, options))
        },
      },
    },
  )

  const {
    data: { user },
  } = await supabase.auth.getUser()

  // Защищаем /library - требуем авторизацию
  if (request.nextUrl.pathname.startsWith("/library") && !user) {
    const url = request.nextUrl.clone()
    url.pathname = "/auth/login"
    return NextResponse.redirect(url)
  }

  return supabaseResponse
}
