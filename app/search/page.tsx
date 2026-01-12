import { Suspense } from "react"
import { BookSearch } from "@/components/book-search"

export default function SearchPage() {
  return (
    <main className="min-h-screen bg-background">
      <Suspense fallback={null}>
        <BookSearch />
      </Suspense>
    </main>
  )
}
