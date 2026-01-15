import React from "react"
import { X } from "lucide-react"

interface FloatingQueryBarProps {
    queryParts: string[]
    setQueryParts: (parts: string[] | ((prev: string[]) => string[])) => void
}

export function FloatingQueryBar({ queryParts, setQueryParts }: FloatingQueryBarProps) {
    if (queryParts.length === 0) return null

    const removePart = (idx: number) => {
        setQueryParts(prev => prev.filter((_, i) => i !== idx))
    }

    const handleSearchAll = () => {
        const combined = queryParts.join(" ")
        window.open(`https://www.google.com/search?q=${encodeURIComponent(combined)}`, "_blank")
    }

    return (
        <div className="fixed top-8 left-1/2 -translate-x-1/2 z-100 flex animate-in slide-in-from-top-4 fade-in">
            <div className="bg-black/80 backdrop-blur-2xl border border-white/10 rounded-2xl px-4 py-2 flex items-center gap-3 shadow-2xl">
                <div className="flex items-center gap-1.5 overflow-x-auto max-w-sm no-scrollbar">
                    {queryParts.map((part, idx) => (
                        <div key={idx} className="flex items-center gap-1 bg-blue-500/20 border border-blue-500/30 rounded-lg px-2 py-1 text-[11px] text-blue-300">
                            {part}
                            <button onClick={() => removePart(idx)}>
                                <X className="w-3 h-3 hover:text-white" />
                            </button>
                        </div>
                    ))}
                </div>
                <button
                    className="text-[11px] font-bold text-blue-400 hover:text-blue-300 uppercase px-2"
                    onClick={handleSearchAll}
                >
                    Найти все
                </button>
            </div>
        </div>
    )
}
