import { Suspense } from "react"
import { Reader } from "@/components/reader"
import { createClient } from "@/lib/supabase/server"
import { redirect } from "next/navigation"

export default async function ReadPage({
  searchParams,
}: {
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>
}) {
  const params = await searchParams
  const bookId = params.book as string

  let initialBook = null
  if (bookId) {
    const supabase = await createClient()
    const { data } = await supabase
      .from("books")
      .select("id, title, author, content, chapters, cover_url, last_chapter, last_page")
      .eq("id", bookId)
      .maybeSingle()

    initialBook = data
  }

  return (
    <main className="h-screen bg-background overflow-hidden">
      <Suspense fallback={null}>
        <Reader initialBook={initialBook} />
      </Suspense>
    </main>
  )
}
