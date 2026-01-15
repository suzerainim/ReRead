"use client"

import { useState } from "react"
import { Button } from "@/components/ui/button"
import { X, Sparkles, Bookmark } from "lucide-react"

export interface WikiResult {
    title: string
    classic?: string
    modern?: string
    url: string
    image?: string
}

interface WikiModalProps {
    wikiData: WikiResult | null
    isWikiLoading: boolean
    onClose: () => void
    onSaveWord?: (word: string, definition: string) => void
}

export function WikiModal({ wikiData, isWikiLoading, onClose, onSaveWord }: WikiModalProps) {
    const [activeWikiTab, setActiveWikiTab] = useState<'classic' | 'modern'>('classic')

    if (!wikiData && !isWikiLoading) return null

    return (
        <div className="fixed inset-0 z-110 flex items-center justify-center p-4 bg-black/60 backdrop-blur-md animate-in fade-in selection-box-trigger">
            <div className="bg-[#1c1c1e] border border-white/10 w-full max-w-sm rounded-4xl shadow-3xl overflow-hidden ring-1 ring-white/5">
                <div className="p-4 border-b border-white/5 flex items-center justify-between bg-white/2">
                    <span className="text-[10px] uppercase font-black text-white/40 ml-4 tracking-[0.2em]">Справка</span>
                    <Button variant="ghost" size="icon" className="h-8 w-8 rounded-full hover:bg-white/5" onClick={onClose}>
                        <X className="w-4 h-4 text-white/60" />
                    </Button>
                </div>

                {!isWikiLoading && wikiData && (
                    <div className="flex p-1 bg-white/5 mx-6 mt-6 rounded-xl border border-white/5">
                        <button
                            onClick={() => setActiveWikiTab('classic')}
                            className={`flex-1 py-2 text-[11px] font-bold rounded-lg transition-all ${activeWikiTab === 'classic' ? 'bg-white/10 text-white shadow-lg' : 'text-white/40 hover:text-white/60'}`}
                        >
                            КЛАССИКА
                        </button>
                        <button
                            onClick={() => setActiveWikiTab('modern')}
                            className={`flex-1 py-2 text-[11px] font-bold rounded-lg transition-all ${activeWikiTab === 'modern' ? 'bg-white/10 text-white shadow-lg' : 'text-white/40 hover:text-white/60'}`}
                        >
                            СОВРЕМЕННОСТЬ
                        </button>
                    </div>
                )}

                <div className="p-4 sm:p-8 pt-6">
                    {isWikiLoading ? (
                        <div className="flex flex-col items-center py-12 gap-4">
                            <div className="w-8 h-8 border-3 border-blue-500/20 border-t-blue-500 rounded-full animate-spin" />
                            <p className="text-xs text-white/40 animate-pulse">Анализ термина...</p>
                        </div>
                    ) : (
                        <div className="space-y-6">
                            {wikiData?.image && (
                                <div className="relative group w-full aspect-video overflow-hidden rounded-2xl border border-white/5 bg-white/5 animate-in fade-in zoom-in-95 duration-700">
                                    <img
                                        src={wikiData.image}
                                        alt={wikiData.title}
                                        className="w-full h-full object-cover transition-transform duration-700 group-hover:scale-105"
                                    />
                                    <div className="absolute inset-x-0 bottom-0 h-1/2 bg-linear-to-t from-black/80 to-transparent" />
                                    <div className="absolute bottom-3 left-4 flex items-center gap-2">
                                        <Sparkles className="w-3 h-3 text-blue-400" />
                                        <span className="text-[9px] font-bold text-white/60 tracking-widest uppercase">Иллюстрация термина</span>
                                    </div>
                                </div>
                            )}
                            <h3 className="text-xl font-black text-white leading-tight">{wikiData?.title}</h3>
                            <div className="animate-in fade-in slide-in-from-bottom-2 duration-500">
                                <p className="text-[14px] text-white/70 leading-relaxed max-h-64 overflow-y-auto pr-2 custom-scrollbar font-medium">
                                    {activeWikiTab === 'classic' ? wikiData?.classic : wikiData?.modern}
                                </p>
                            </div>
                            <div className="flex gap-2">
                                <Button asChild className="flex-1 bg-white/5 hover:bg-white/10 border border-white/10 h-11 rounded-2xl font-bold transition-all hover:scale-[1.02]">
                                    <a href={wikiData?.url} target="_blank" rel="noopener noreferrer">
                                        <span className="hidden sm:inline">Википедия</span>
                                        <span className="sm:hidden">Вики</span>
                                    </a>
                                </Button>
                                <Button
                                    onClick={() => onSaveWord?.(wikiData?.title || "", activeWikiTab === 'classic' ? wikiData?.classic || "" : wikiData?.modern || "")}
                                    className="px-5 bg-blue-500/10 hover:bg-blue-500/20 text-blue-400 border border-blue-500/20 h-11 rounded-2xl font-bold transition-all hover:scale-[1.02]"
                                >
                                    <Bookmark className="w-4 h-4 mr-2" />
                                    <span>Сохранить</span>
                                </Button>
                            </div>
                        </div>
                    )}
                </div>
            </div>
        </div>
    )
}
