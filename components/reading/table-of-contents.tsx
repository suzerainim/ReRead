"use client"

import React from "react"
import { X, Check } from "lucide-react"
import { Button } from "@/components/ui/button"

interface TableOfContentsProps {
    chapters: { title: string }[]
    currentIndex: number
    onChapterSelect: (index: number) => void
    onClose: () => void
}

export function TableOfContents({ chapters, currentIndex, onChapterSelect, onClose }: TableOfContentsProps) {
    return (
        <div className="fixed inset-0 z-50 flex justify-end">
            {/* Backdrop */}
            <div
                className="absolute inset-0 bg-black/60 backdrop-blur-sm animate-in fade-in duration-300"
                onClick={onClose}
            />

            {/* Panel */}
            <div className="relative w-full max-w-sm h-full bg-[#1c1c1e]/80 backdrop-blur-2xl border-l border-white/10 shadow-2xl flex flex-col animate-in slide-in-from-right duration-500 ease-out">
                <div className="p-6 border-b border-white/5 flex items-center justify-between">
                    <div>
                        <h2 className="text-xl font-bold text-white tracking-tight">Содержание</h2>
                        <p className="text-xs text-white/40 uppercase tracking-widest font-bold mt-1">
                            {chapters.length} глав
                        </p>
                    </div>
                    <Button
                        variant="ghost"
                        size="icon"
                        className="rounded-xl hover:bg-white/5 h-10 w-10"
                        onClick={onClose}
                    >
                        <X className="w-5 h-5" />
                    </Button>
                </div>

                <div className="flex-1 overflow-y-auto p-4 space-y-1 scrollbar-thin scrollbar-thumb-white/10">
                    {chapters.map((chapter, index) => {
                        const isActive = index === currentIndex
                        return (
                            <button
                                key={index}
                                onClick={() => {
                                    onChapterSelect(index)
                                    onClose()
                                }}
                                className={`w-full text-left p-4 rounded-xl transition-all duration-200 group relative overflow-hidden ${isActive
                                    ? "bg-blue-600/10 text-blue-400 font-bold"
                                    : "text-white/60 hover:bg-white/5 hover:text-white"
                                    }`}
                            >
                                {isActive && (
                                    <div className="absolute left-0 top-1/2 -translate-y-1/2 w-1 h-8 bg-blue-500 rounded-r-full shadow-[0_0_15px_rgba(59,130,246,0.5)]" />
                                )}

                                <div className="flex items-start gap-4">
                                    <span className={`text-[10px] font-black uppercase mt-1 w-6 shrink-0 ${isActive ? "text-blue-500" : "opacity-20"}`}>
                                        {(index + 1).toString().padStart(2, '0')}
                                    </span>
                                    <div className="flex-1 min-w-0">
                                        <div className="flex items-center justify-between gap-2">
                                            <span className="truncate leading-tight block">
                                                {chapter.title || `Глава ${index + 1}`}
                                            </span>
                                            {isActive && <Check className="w-4 h-4 shrink-0" />}
                                        </div>
                                    </div>
                                </div>
                            </button>
                        )
                    })}
                </div>
            </div>
        </div>
    )
}
