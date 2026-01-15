import React from "react"
import { Search, Plus, Copy, Headphones, PlayCircle } from "lucide-react"

interface SelectionTooltipProps {
    selectionBox: { top: number; left: number; paragraphOffset?: number } | null
    onPlaySelection: () => void
    onDoubleClickParagraph: (offset: number) => void
    onWikiLookup: () => void
    onAddNote: () => void
    onCopyQuote: () => void
    quoteLabel: string
}

export function SelectionTooltip({
    selectionBox,
    onPlaySelection,
    onDoubleClickParagraph,
    onWikiLookup,
    onAddNote,
    onCopyQuote,
    quoteLabel
}: SelectionTooltipProps) {
    if (!selectionBox) return null

    return (
        <div
            className="fixed z-120 -translate-x-1/2 animate-in fade-in zoom-in-95 slide-in-from-bottom-2 duration-300"
            style={{
                top: Math.min(window.innerHeight - 80, Math.max(80, selectionBox.top)),
                left: selectionBox.left
            }}
        >
            <div className="flex items-center bg-[#1c1c1e]/90 backdrop-blur-3xl border border-white/10 rounded-2xl shadow-[0_20px_50px_rgba(0,0,0,0.5),0_0_0_1px_rgba(59,130,246,0.1)] overflow-hidden h-12 px-2 selection-box-trigger">
                <button
                    onClick={onPlaySelection}
                    className="w-10 h-10 rounded-xl text-blue-400 hover:bg-blue-500/10 transition-all flex items-center justify-center shrink-0 group/btn"
                    title="Озвучить выделенное"
                >
                    <div className="relative">
                        <Headphones className="w-4.5 h-4.5 transition-transform group-hover/btn:scale-110" />
                        <div className="absolute -top-1 -right-1 w-2 h-2 bg-blue-500 rounded-full animate-pulse blur-[0.5px]" />
                    </div>
                </button>

                {selectionBox.paragraphOffset !== undefined && (
                    <>
                        <div className="w-px h-6 bg-white/10 mx-1.5" />
                        <button
                            onClick={() => onDoubleClickParagraph(selectionBox.paragraphOffset!)}
                            className="w-10 h-10 rounded-xl text-cyan-400 hover:bg-cyan-500/10 transition-all flex items-center justify-center shrink-0 group/btn2"
                            title="Читать с этого абзаца"
                        >
                            <PlayCircle className="w-4.5 h-4.5 transition-transform group-hover/btn2:scale-110" />
                        </button>
                    </>
                )}

                <div className="w-px h-5 bg-white/10 mx-1" />

                <button
                    onClick={onWikiLookup}
                    className="px-4 h-full text-[12px] font-bold text-white hover:bg-white/5 transition-colors flex items-center gap-2"
                >
                    <Search className="w-3.5 h-3.5 text-blue-400" />
                    Справка
                </button>

                <div className="w-px h-5 bg-white/10 mx-1" />

                <button
                    className="px-4 h-full text-[12px] font-bold text-white hover:bg-white/5 transition-colors flex items-center gap-2"
                    onClick={onAddNote}
                >
                    <Plus className="w-3.5 h-3.5 text-purple-400" />
                    Заметка
                </button>

                <div className="w-px h-5 bg-white/10 mx-1" />

                <button
                    className="px-4 h-full text-[12px] font-bold text-white hover:bg-white/5 flex items-center gap-2 transition-all active:scale-95"
                    onClick={onCopyQuote}
                    id="copy-quote-btn"
                >
                    <Copy className="w-3.5 h-3.5 text-emerald-400" />
                    {quoteLabel}
                </button>
            </div>
        </div>
    )
}
