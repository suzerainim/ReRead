import { Suspense } from "react"
import { Reader } from "@/components/reader"

export default function ReadPage() {
  return (
    <main className="h-screen bg-background">
      <Suspense fallback={null}>
        <Reader />
      </Suspense>
    </main>
  )
}
