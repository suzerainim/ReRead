import React from "react"
import { FileText, X } from "lucide-react"
import { Button } from "@/components/ui/button"

interface RecapModalProps {
    isOpen: boolean
    onClose: () => void
    isGenerating: boolean
    text: string | null
}

export function RecapModal({ isOpen, onClose, isGenerating, text }: RecapModalProps) {
    if (!isOpen) return null

    return (
        <div className="fixed inset-0 z-120 flex items-center justify-center p-4 bg-black/60 backdrop-blur-md animate-in fade-in duration-300">
            <div className="bg-[#1c1c1e] border border-white/10 w-full max-w-2xl rounded-3xl shadow-3xl overflow-hidden flex flex-col max-h-[85vh] scale-100 animate-in zoom-in-95 duration-300">
                <div className="p-3 border-b border-white/5 flex items-center justify-between">
                    <div className="flex items-center gap-2 ml-2">
                        <FileText className="w-4 h-4 text-amber-400" />
                        <span className="text-[10px] uppercase font-bold text-white/40 tracking-widest">Анализ AI</span>
                    </div>
                    <Button variant="ghost" size="icon" className="h-7 w-7 rounded-full" onClick={onClose}>
                        <X className="w-4 h-4 text-white/60" />
                    </Button>
                </div>
                <div className="flex-1 overflow-y-auto p-8 custom-scrollbar">
                    {isGenerating ? (
                        <div className="flex flex-col items-center justify-center py-20 gap-4">
                            <div className="w-8 h-8 border-2 border-amber-500/20 border-t-amber-500 rounded-full animate-spin" />
                            <p className="text-sm text-white/60">Анализирую главу...</p>
                        </div>
                    ) : (
                        <div className="text-white/90 leading-relaxed whitespace-pre-wrap font-serif text-base">
                            {text}
                        </div>
                    )}
                </div>
                {!isGenerating && (
                    <div className="p-3 border-t border-white/5 bg-white/2 flex justify-end">
                        <Button onClick={onClose} className="bg-amber-600 hover:bg-amber-500 h-8 text-xs font-bold rounded-lg px-6">
                            Понятно
                        </Button>
                    </div>
                )}
            </div>
        </div>
    )
}
