"use client"

import React, { RefObject } from "react"
import {
    List, Search, Settings, Clock, ChevronUp, ChevronDown,
    Home, X, Volume2, Headphones, Download, Zap,
    Activity, FileText, Heart, MoreVertical, Check, Sparkles
} from "lucide-react"
import { Button } from "@/components/ui/button"
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuTrigger,
    DropdownMenuSeparator,
    DropdownMenuLabel,
} from "@/components/ui/dropdown-menu"

export interface Voice {
    id: string;
    name: string;
    lang: string;
    category?: string;
}

interface SearchResult {
    chapterIndex: number;
    pageIndex: number;
    text: string;
}

interface ReadingHeaderProps {
    t: any
    showControls: boolean
    showSearch: boolean
    setShowSearch: (val: boolean) => void
    searchInputRef: RefObject<HTMLInputElement | null>
    searchQuery: string
    setSearchQuery: (val: string) => void
    searchResults: SearchResult[]
    currentSearchResultIndex: number
    goToPrevSearchResult: () => void
    goToNextSearchResult: () => void
    handleSafeClose: () => void
    onToggleToc: () => void
    currentChapterIndex: number
    chapters: any[]
    showNotesPanel: boolean
    setShowNotesPanel: (val: boolean) => void
    onShowPricing?: () => void
    handleGenerateRecap: () => void
    canDownload: boolean
    downloadAudio: () => void
    showSpeedPicker: boolean
    setShowSpeedPicker: (val: boolean) => void
    playbackRate: number
    setPlaybackRate: (val: number) => void
    tempoMode: string
    setTempoMode: (val: string) => void
    onToggleSettings: () => void
    sessionSeconds: number
    dailyGoalMinutes: number
    isPlaying: boolean
    availableVoices: Voice[]
    voiceId: string
    setVoiceId: (id: string) => void
    showVoicePicker: boolean
    setShowVoicePicker: (val: boolean) => void
    onVoiceChange: (id: string) => void
}

export function ReadingHeader({
    t,
    showControls,
    showSearch,
    setShowSearch,
    searchInputRef,
    searchQuery,
    setSearchQuery,
    searchResults,
    currentSearchResultIndex,
    goToPrevSearchResult,
    goToNextSearchResult,
    handleSafeClose,
    onToggleToc,
    currentChapterIndex,
    chapters,
    showNotesPanel,
    setShowNotesPanel,
    onShowPricing,
    handleGenerateRecap,
    canDownload,
    downloadAudio,
    showSpeedPicker,
    setShowSpeedPicker,
    playbackRate,
    setPlaybackRate,
    tempoMode,
    setTempoMode,
    onToggleSettings,
    sessionSeconds,
    dailyGoalMinutes,
    isPlaying,
    availableVoices,
    voiceId,
    setVoiceId,
    showVoicePicker,
    setShowVoicePicker,
    onVoiceChange
}: ReadingHeaderProps) {

    const VOICES = [
        { id: "uk-UA-Wavenet-A", name: "Оксана", lang: "uk" },
        { id: "uk-UA-Wavenet-B", name: "Микола", lang: "uk" },
        { id: "en-US-Neural2-F", name: "Sarah", lang: "en" },
        { id: "en-GB-Neural2-B", name: "James", lang: "en" }
    ]

    return (
        <div className="fixed top-6 left-1/2 -translate-x-1/2 z-50 w-full max-w-[95%] sm:max-w-[90%] md:max-w-4xl no-book-scroll pointer-events-none">
            <div
                className={`
          w-full flex items-center justify-between px-2 sm:px-4 py-1.5 sm:py-2
          bg-[#1c1c1e]/20 backdrop-blur-xl border border-white/5 rounded-2xl shadow-[0_20px_50px_-12px_rgba(0,0,0,0.5)]
          transition-all duration-700 ease-[cubic-bezier(0.23,1,0.32,1)] pointer-events-auto
          ${showControls || showSearch ? "translate-y-0 opacity-100 scale-100" : "-translate-y-8 opacity-0 scale-95 pointer-events-none"}
          hover:bg-[#1c1c1e]/80 hover:backdrop-blur-3xl hover:border-white/15
          ${showSearch ? "ring-2 ring-blue-500/30 bg-[#1c1c1e]/90 backdrop-blur-3xl opacity-100! translate-y-0!" : ""}
        `}
            >
                {showSearch ? (
                    <div className="flex-1 flex items-center gap-3 px-2">
                        <Search className="w-4 h-4 text-blue-400" />
                        <input
                            ref={searchInputRef}
                            type="text"
                            autoFocus
                            placeholder={t.search || "Поиск в книге..."}
                            className="flex-1 bg-transparent border-none text-sm text-white outline-none placeholder:text-white/20"
                            value={searchQuery}
                            onChange={(e) => setSearchQuery(e.target.value)}
                            onKeyDown={(e) => {
                                if (e.key === 'Escape') setShowSearch(false)
                                if (e.key === 'Enter') {
                                    if (e.shiftKey) goToPrevSearchResult()
                                    else goToNextSearchResult()
                                }
                            }}
                        />
                        {searchResults.length > 0 && (
                            <div className="flex items-center gap-1 text-[10px] font-mono text-white/40">
                                <span>{currentSearchResultIndex + 1} / {searchResults.length}</span>
                                <div className="flex items-center ml-2 border-l border-white/10 pl-2">
                                    <button id="search-prev-btn" onClick={goToPrevSearchResult} className="p-1 hover:text-white" aria-label="Предыдущий результат"><ChevronUp className="w-3 h-3" /></button>
                                    <button id="search-next-btn" onClick={goToNextSearchResult} className="p-1 hover:text-white" aria-label="Следующий результат"><ChevronDown className="w-3 h-3" /></button>
                                </div>
                            </div>
                        )}
                        <Button id="search-close-btn" variant="ghost" size="icon" className="h-7 w-7 rounded-full text-white/40 hover:text-white" onClick={() => setShowSearch(false)} aria-label="Закрыть поиск">
                            <X className="w-4 h-4" />
                        </Button>
                    </div>
                ) : (
                    <>
                        {/* Left Side: Navigation & Chapter Info */}
                        <div className="flex items-center gap-1.5 sm:gap-3 overflow-hidden">
                            <Button id="home-btn" variant="ghost" size="icon" className="h-8 w-8 sm:h-7 sm:w-7 text-white/40 hover:text-white" onClick={handleSafeClose} title="В главное меню" aria-label="В главное меню">
                                <Home className="w-4 h-4 sm:w-3.5 sm:h-3.5" />
                            </Button>

                            <div className="h-4 w-px bg-white/10 mx-0.5" />

                            <button
                                id="toc-btn"
                                onClick={onToggleToc}
                                className="group flex flex-col items-start overflow-hidden hover:bg-white/5 px-2 py-0.5 rounded-lg transition-all"
                                aria-label="Открыть содержание"
                            >
                                <div className="flex items-center gap-2">
                                    <span className="text-[9px] font-black text-blue-500 uppercase tracking-[0.15em] whitespace-nowrap opacity-80 group-hover:opacity-100 transition-opacity">ГЛАВА {currentChapterIndex + 1}</span>
                                </div>
                                <span className="text-[11px] sm:text-xs text-white/80 font-semibold truncate max-w-35 sm:max-w-60 group-hover:text-white transition-colors">
                                    {chapters[currentChapterIndex]?.title || "Без названия"}
                                </span>
                            </button>
                        </div>

                        {/* Right Side: Tools & Timer */}
                        <div className="flex items-center gap-0.5 sm:gap-1">
                            {/* Mobile "More" Menu */}
                            <div className="flex sm:hidden">
                                <DropdownMenu>
                                    <DropdownMenuTrigger asChild>
                                        <Button id="mobile-more-btn" variant="ghost" size="icon" className="h-8 w-8 text-gray-400 hover:text-white" aria-label="Дополнительные инструменты">
                                            <MoreVertical className="w-4 h-4" />
                                        </Button>
                                    </DropdownMenuTrigger>
                                    <DropdownMenuContent align="end" className="w-56 bg-[#18181b] border-white/10 text-white p-1">
                                        <DropdownMenuLabel className="text-[10px] text-white/40 uppercase tracking-widest px-2 py-1.5">{t.materials}</DropdownMenuLabel>
                                        <DropdownMenuItem onClick={() => setShowNotesPanel(!showNotesPanel)} className="rounded-lg">
                                            <List className="mr-2 h-4 w-4" />
                                            <span>{t.notes}</span>
                                        </DropdownMenuItem>
                                        <DropdownMenuItem onClick={onShowPricing} className="rounded-lg">
                                            <Sparkles className="mr-2 h-4 w-4 text-blue-400" />
                                            <span>Премиум</span>
                                        </DropdownMenuItem>
                                        <DropdownMenuItem onClick={handleGenerateRecap} className="rounded-lg">
                                            <FileText className="mr-2 h-4 w-4 text-amber-400" />
                                            <span>{t.aiRecap}</span>
                                        </DropdownMenuItem>

                                        <DropdownMenuSeparator className="bg-white/5 my-1" />

                                        {canDownload && (
                                            <DropdownMenuItem onClick={downloadAudio} className="rounded-lg">
                                                <Download className="mr-2 h-4 w-4 text-blue-400" />
                                                <span>{t.download}</span>
                                            </DropdownMenuItem>
                                        )}

                                        <DropdownMenuItem onClick={() => setShowSpeedPicker(!showSpeedPicker)} className="rounded-lg">
                                            <Zap className="mr-2 h-4 w-4 text-amber-500" />
                                            <span>Скорость ({playbackRate}x)</span>
                                        </DropdownMenuItem>
                                        <DropdownMenuItem onClick={() => setTempoMode(tempoMode === 'smooth' ? 'off' : 'smooth')} className="rounded-lg">
                                            <Activity className={`mr-2 h-4 w-4 ${tempoMode === 'smooth' ? 'text-cyan-400' : ''}`} />
                                            <span>Темп {tempoMode === 'smooth' ? 'Smooth' : 'Normal'}</span>
                                        </DropdownMenuItem>

                                        <DropdownMenuSeparator className="bg-white/5 my-1" />

                                        <DropdownMenuItem onClick={onToggleSettings} className="rounded-lg">
                                            <Settings className="mr-2 h-4 w-4" />
                                            <span>{t.settings}</span>
                                        </DropdownMenuItem>
                                    </DropdownMenuContent>
                                </DropdownMenu>

                                {/* Session Stats */}
                                <div className="flex items-center gap-2 px-2 py-1 rounded-lg bg-blue-500/5 border border-blue-500/10 mr-1 sm:mr-2">
                                    <div className="relative w-4 h-4 flex items-center justify-center">
                                        <Clock className="w-2.5 h-2.5 text-blue-400" />
                                        <svg className="absolute inset-0 w-4 h-4 -rotate-90">
                                            <circle cx="8" cy="8" r="7" fill="transparent" stroke="currentColor" strokeWidth="2" className="text-white/5" />
                                            <circle
                                                cx="8" cy="8" r="7" fill="transparent" stroke="currentColor" strokeWidth="2"
                                                className="text-blue-500 transition-all duration-500"
                                                strokeDasharray={44}
                                                strokeDashoffset={44 - (44 * Math.min(100, (sessionSeconds / (dailyGoalMinutes * 60)) * 100)) / 100}
                                            />
                                        </svg>
                                    </div>
                                    <span className="text-[10px] font-mono font-bold text-blue-400/80">{Math.floor(sessionSeconds / 60)}м</span>
                                </div>
                            </div>

                            {/* Desktop/Tablet Tools */}
                            <div className="hidden sm:flex items-center gap-1">
                                <Button
                                    id="notes-panel-btn"
                                    variant="ghost"
                                    size="icon"
                                    className={`h-7 w-7 transition-colors ${showNotesPanel ? 'text-purple-400 bg-purple-500/10' : 'text-gray-400 hover:text-white'}`}
                                    onClick={() => setShowNotesPanel(!showNotesPanel)}
                                    title={t.notes}
                                    aria-label={t.notes}
                                >
                                    <List className="w-3.5 h-3.5" />
                                </Button>

                                <Button
                                    id="pricing-btn"
                                    variant="ghost"
                                    size="icon"
                                    className="h-7 w-7 text-blue-400/80 hover:text-blue-400"
                                    onClick={onShowPricing}
                                    title="Тарифы"
                                    aria-label="Тарифы"
                                >
                                    <Zap className="w-3.5 h-3.5" />
                                </Button>

                                <Button
                                    id="ai-recap-btn"
                                    variant="ghost"
                                    size="icon"
                                    className="h-7 w-7 text-amber-500/80 hover:text-amber-500"
                                    onClick={handleGenerateRecap}
                                    title={t.aiRecap}
                                    aria-label={t.aiRecap}
                                >
                                    <Sparkles className="w-3.5 h-3.5" />
                                </Button>

                                <div className="h-4 w-px bg-white/10 mx-1" />

                                <div className="flex items-center gap-1">
                                    <div className="relative">
                                        <Button
                                            id="speed-picker-btn"
                                            variant="ghost"
                                            size="icon"
                                            className={`h-7 w-7 transition-colors ${showSpeedPicker ? 'text-amber-500 bg-amber-500/10' : 'text-gray-400 hover:text-white'}`}
                                            onClick={() => setShowSpeedPicker(!showSpeedPicker)}
                                            title="Скорость"
                                            aria-label="Настроить скорость чтения"
                                        >
                                            <Zap className="w-3.5 h-3.5" />
                                        </Button>
                                        {showSpeedPicker && (
                                            <div className="absolute top-9 right-0 w-24 bg-[#1c1c1e] border border-white/10 rounded-xl shadow-3xl p-1 z-120 animate-in zoom-in-95 duration-200">
                                                {[0.8, 1.0, 1.2, 1.5, 2.0].map(speed => (
                                                    <button
                                                        key={speed}
                                                        className={`w-full text-left px-3 py-1.5 text-xs rounded-lg transition-colors ${playbackRate === speed ? "bg-amber-500/20 text-amber-500" : "text-white/60 hover:bg-white/5 hover:text-white"}`}
                                                        onClick={() => { setPlaybackRate(speed); setShowSpeedPicker(false); }}
                                                    >
                                                        {speed}x
                                                    </button>
                                                ))}
                                            </div>
                                        )}
                                    </div>

                                    <Button
                                        id="tempo-mode-btn"
                                        variant="ghost"
                                        size="icon"
                                        className={`h-7 w-7 transition-colors ${tempoMode === 'smooth' ? 'text-cyan-400 bg-cyan-500/10' : 'text-gray-400 hover:text-white'}`}
                                        onClick={() => setTempoMode(tempoMode === 'smooth' ? 'off' : 'smooth')}
                                        title="Темп"
                                        aria-label="Режим темпа"
                                    >
                                        <Activity className="w-3.5 h-3.5" />
                                    </Button>

                                    <div className="relative">
                                        <Button
                                            id="voice-picker-btn"
                                            variant="ghost"
                                            size="icon"
                                            className={`h-7 w-7 transition-colors ${showVoicePicker ? 'text-blue-400 bg-blue-500/10' : 'text-gray-400 hover:text-white'}`}
                                            onClick={() => setShowVoicePicker(!showVoicePicker)}
                                            title="Голос"
                                            aria-label="Выбрать голос чтения"
                                        >
                                            {voiceId.includes("uk") ? <Volume2 className="w-3.5 h-3.5" /> : <Headphones className="w-3.5 h-3.5" />}
                                        </Button>
                                        {showVoicePicker && (
                                            <div className="absolute top-9 right-0 w-64 bg-[#1c1c1e] border border-white/10 rounded-xl shadow-3xl p-1 z-120 animate-in zoom-in-95 duration-200">
                                                <div className="max-h-80 overflow-y-auto custom-scrollbar">
                                                    <div className="px-3 py-2 text-[10px] font-bold text-blue-500 uppercase tracking-widest border-b border-white/5 mb-1">
                                                        Google Cloud (Українська)
                                                    </div>
                                                    {VOICES.filter(v => v.lang === "uk").map((v: any) => (
                                                        <button
                                                            key={v.id}
                                                            className={`w-full text-left px-3 py-1.5 text-xs rounded-lg transition-colors flex items-center justify-between ${voiceId === v.id ? "bg-blue-500/20 text-blue-400" : "text-white/60 hover:bg-white/5 hover:text-white"}`}
                                                            onClick={() => onVoiceChange(v.id)}
                                                        >
                                                            <div className="flex flex-col">
                                                                <span>{v.name}</span>
                                                                <span className="text-[8px] opacity-40">Premium UA Quality</span>
                                                            </div>
                                                            {voiceId === v.id && <Check className="w-3 h-3" />}
                                                        </button>
                                                    ))}

                                                    <div className="px-3 py-2 text-[10px] font-bold text-amber-500 uppercase tracking-widest border-b border-white/5 mt-2 mb-1">
                                                        ElevenLabs (International)
                                                    </div>
                                                    {VOICES.filter(v => v.lang !== "uk").map((v: any) => (
                                                        <button
                                                            key={v.id}
                                                            className={`w-full text-left px-3 py-1.5 text-xs rounded-lg transition-colors flex items-center justify-between ${voiceId === v.id ? "bg-blue-500/20 text-blue-400" : "text-white/60 hover:bg-white/5 hover:text-white"}`}
                                                            onClick={() => onVoiceChange(v.id)}
                                                        >
                                                            <div className="flex flex-col">
                                                                <span>{v.name}</span>
                                                                <span className="text-[8px] opacity-40">Premium Quality</span>
                                                            </div>
                                                            {voiceId === v.id && <Check className="w-3 h-3" />}
                                                        </button>
                                                    ))}

                                                    <div className="px-3 py-2 text-[10px] font-bold text-white/40 uppercase tracking-widest border-b border-white/5 mt-2 mb-1">
                                                        Системные (Free)
                                                    </div>
                                                    {availableVoices?.map((v: any) => (
                                                        <button
                                                            key={v.id}
                                                            className={`w-full text-left px-3 py-1.5 text-xs rounded-lg transition-colors flex items-center justify-between ${voiceId === v.id ? "bg-white/10 text-white" : "text-white/60 hover:bg-white/5 hover:text-white"}`}
                                                            onClick={() => onVoiceChange(v.id)}
                                                        >
                                                            <span className="truncate max-w-37.5">{v.name}</span>
                                                            {voiceId === v.id && <Check className="w-3 h-3" />}
                                                        </button>
                                                    ))}
                                                </div>
                                            </div>
                                        )}
                                    </div>

                                    {canDownload && (
                                        <Button
                                            id="download-audio-btn"
                                            variant="ghost"
                                            size="icon"
                                            className="h-7 w-7 text-blue-400 hover:text-blue-300"
                                            onClick={downloadAudio}
                                            title={t.download}
                                            aria-label={t.download}
                                        >
                                            <Download className="w-3.5 h-3.5" />
                                        </Button>
                                    )}
                                </div>

                                <div className="h-4 w-px bg-white/10 mx-1" />

                                <div className="flex items-center gap-2 px-2 py-1 rounded-lg bg-blue-500/5 border border-blue-500/10">
                                    <div className="relative w-4 h-4 flex items-center justify-center">
                                        <Clock className="w-2.5 h-2.5 text-blue-400" />
                                        <svg className="absolute inset-0 w-4 h-4 -rotate-90">
                                            <circle cx="8" cy="8" r="7" fill="transparent" stroke="currentColor" strokeWidth="2" className="text-white/5" />
                                            <circle
                                                cx="8" cy="8" r="7" fill="transparent" stroke="currentColor" strokeWidth="2"
                                                className="text-blue-500 transition-all duration-500"
                                                strokeDasharray={44}
                                                strokeDashoffset={44 - (44 * Math.min(100, (sessionSeconds / (dailyGoalMinutes * 60)) * 100)) / 100}
                                            />
                                        </svg>
                                    </div>
                                    <span className="text-[10px] font-mono font-bold text-blue-400/80">{Math.floor(sessionSeconds / 60)}м</span>
                                </div>

                                <Button
                                    id="header-settings-btn"
                                    variant="ghost"
                                    size="icon"
                                    className="h-7 w-7 text-white/40 hover:text-white"
                                    onClick={onToggleSettings}
                                    title={t.settings}
                                    aria-label={t.settings}
                                >
                                    <Settings className="w-3.5 h-3.5" />
                                </Button>
                            </div>
                        </div>
                    </>
                )}
            </div>
        </div>
    )
}
