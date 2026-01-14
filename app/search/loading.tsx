import { Skeleton } from "@/components/ui/skeleton"

export default function Loading() {
  return (
    <div className="flex flex-col h-screen bg-[#0a0a0b]">
      <div className="h-16 border-b border-white/5 flex items-center px-6 bg-black/20">
        <Skeleton className="h-10 w-full max-w-xl rounded-xl bg-white/5" />
      </div>
      <main className="flex-1 p-6 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {[1, 2, 3, 4, 5, 6].map(i => (
          <Skeleton key={i} className="h-48 w-full rounded-2xl bg-white/5" />
        ))}
      </main>
    </div>
  )
}
