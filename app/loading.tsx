import { Book } from "lucide-react"

export default function Loading() {
  return (
    <div className="fixed inset-0 bg-[#0a0a0b] flex flex-col items-center justify-center z-50">
      <div className="relative">
        <div className="w-16 h-16 rounded-2xl bg-blue-600 flex items-center justify-center shadow-[0_0_30px_rgba(37,99,235,0.4)] animate-pulse">
          <Book className="w-8 h-8 text-white" />
        </div>
        <div className="absolute inset-0 w-16 h-16 rounded-2xl border-2 border-blue-500/20 animate-ping" />
      </div>
      <div className="mt-6 flex flex-col items-center gap-2">
        <h2 className="text-white font-bold tracking-tighter text-xl">ReRead</h2>
        <div className="flex gap-1">
          <div className="w-1.5 h-1.5 rounded-full bg-blue-500 animate-bounce [animation-delay:-0.3s]" />
          <div className="w-1.5 h-1.5 rounded-full bg-blue-500 animate-bounce [animation-delay:-0.15s]" />
          <div className="w-1.5 h-1.5 rounded-full bg-blue-500 animate-bounce" />
        </div>
      </div>
    </div>
  )
}
