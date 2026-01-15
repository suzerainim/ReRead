import { createClient } from "@/lib/supabase/server"
import { redirect } from "next/navigation"
import { LibraryView } from "@/components/library-view"

export default async function LibraryPage() {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()

  if (!user) {
    redirect("/auth/login")
  }

  // Получаем книги пользователя (только необходимые поля для списка)
  const { data: books } = await supabase
    .from("books")
    .select("id, title, author, cover_url, total_pages, created_at, reading_progress(*)")
    .eq("user_id", user.id)
    .order("updated_at", { ascending: false })

  return (
    <main className="min-h-screen bg-background">
      <LibraryView books={books || []} userId={user.id} />
    </main>
  )
}
