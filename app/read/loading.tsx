import { Skeleton } from "@/components/ui/skeleton"

export default function Loading() {
  return (
    <div className="flex flex-col h-screen bg-[#0a0a0b]">
      {/* Header Skeleton */}
      <div className="h-10 border-b border-white/5 flex items-center justify-between px-4 bg-black/20">
        <div className="flex gap-2">
          <Skeleton className="h-7 w-7 rounded-sm bg-white/5" />
          <Skeleton className="h-7 w-24 bg-white/5" />
        </div>
        <div className="flex gap-2">
          <Skeleton className="h-7 w-7 bg-white/5 rounded-sm" />
          <Skeleton className="h-7 w-7 bg-white/5 rounded-sm" />
        </div>
      </div>

      {/* Content Skeleton */}
      <div className="flex-1 flex flex-col items-center justify-center p-12 space-y-6">
        <Skeleton className="h-8 w-1/3 bg-white/5 mx-auto" />
        <div className="w-full max-w-2xl space-y-4">
          <Skeleton className="h-4 w-full bg-white/5" />
          <Skeleton className="h-4 w-full bg-white/5" />
          <Skeleton className="h-4 w-2/3 bg-white/5" />
          <div className="h-10" />
          <Skeleton className="h-4 w-full bg-white/5" />
          <Skeleton className="h-4 w-5/6 bg-white/5" />
          <Skeleton className="h-4 w-full bg-white/5" />
        </div>
      </div>
    </div>
  )
}
