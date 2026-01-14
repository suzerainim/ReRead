import { Skeleton } from "@/components/ui/skeleton"

export default function LibraryLoading() {
    return (
        <div className="flex h-screen bg-[#0a0a0b] overflow-hidden">
            {/* Sidebar Skeleton */}
            <aside className="hidden lg:flex w-64 border-r border-white/5 flex-col p-6 gap-8 bg-black/20 backdrop-blur-3xl">
                <div className="flex items-center gap-3">
                    <Skeleton className="w-8 h-8 rounded-xl bg-white/5" />
                    <Skeleton className="h-6 w-32 bg-white/5" />
                </div>
                <div className="space-y-4">
                    {[1, 2, 3, 4].map((i) => (
                        <Skeleton key={i} className="h-10 w-full rounded-xl bg-white/5" />
                    ))}
                </div>
            </aside>

            {/* Main Content Skeleton */}
            <div className="flex-1 flex flex-col min-w-0 bg-[#1e1e1e]">
                <header className="h-14 border-b border-white/5 flex items-center justify-between px-6 bg-black/20">
                    <Skeleton className="h-8 w-48 bg-white/5 rounded-xl" />
                    <div className="flex gap-2">
                        <Skeleton className="h-9 w-9 bg-white/5 rounded-xl" />
                        <Skeleton className="h-9 w-32 bg-white/5 rounded-xl" />
                    </div>
                </header>

                <main className="flex-1 p-6 space-y-8">
                    <div className="space-y-2">
                        <Skeleton className="h-4 w-24 bg-blue-500/20 rounded-full" />
                        <Skeleton className="h-10 w-64 bg-white/5 rounded-xl" />
                        <Skeleton className="h-4 w-48 bg-white/5 rounded-xl" />
                    </div>

                    <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-6 gap-8 pb-20">
                        {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12].map((i) => (
                            <div key={i} className="space-y-4">
                                <Skeleton className="aspect-2/3 w-full rounded-lg bg-white/5" />
                                <div className="space-y-2">
                                    <Skeleton className="h-4 w-full bg-white/5" />
                                    <Skeleton className="h-3 w-1/2 bg-white/5" />
                                </div>
                            </div>
                        ))}
                    </div>
                </main>
            </div>
        </div>
    )
}
