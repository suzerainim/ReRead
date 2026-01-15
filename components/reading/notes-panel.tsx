"use client"

import { Button } from "@/components/ui/button"
import { X, Trash2, Bookmark as BookmarkIcon } from "lucide-react"
import { translations, Language } from "@/lib/translations"
import type { Note, Bookmark } from "./types"

interface NotesPanelProps {
    show: boolean
    onClose: () => void
    notes: Note[]
    bookmarks: Bookmark[]
    onDeleteNote: (id: string) => void
    onNavigate: (chapterIndex: number, pageIndex: number) => void
    language: Language
}

export function NotesPanel({
    show,
    onClose,
    notes,
    bookmarks,
    onDeleteNote,
    onNavigate,
    language
}: NotesPanelProps) {
    const t = translations[language || "ru"].reader

    if (!show) return null

    return (
        <div className="fixed inset-y-0 right-0 w-80 bg-[#1c1c1e] border-l border-white/10 z-100 shadow-3xl animate-in slide-in-from-right duration-300 flex flex-col no-book-scroll">
            <div className="p-4 border-b border-white/5 flex items-center justify-between shrink-0">
                <span className="text-xs font-bold text-white/60">{t.materials}</span>
                <Button variant="ghost" size="icon" className="h-8 w-8" onClick={onClose}>
                    <X className="w-4 h-4" />
                </Button>
            </div>

            <div className="flex-1 overflow-y-auto p-4 space-y-8 no-scrollbar pb-20">
                {/* Bookmarks Section */}
                <section>
                    <h4 className="text-[10px] font-bold text-white/30 uppercase tracking-widest mb-4">{t.bookmarks}</h4>
                    {bookmarks.length === 0 ? (
                        <p className="text-[11px] text-white/20 italic">{t.noBookmarks}</p>
                    ) : (
                        <div className="grid grid-cols-2 gap-2">
                            {bookmarks.map((b, i) => (
                                <button
                                    key={i}
                                    onClick={() => onNavigate(b.chapterIndex, b.pageIndex)}
                                    className="bg-white/5 p-2.5 rounded-xl text-[10px] text-white/60 hover:bg-white/10 border border-white/5 text-left transition-all group"
                                >
                                    <div className="flex items-center gap-1.5 mb-1">
                                        <BookmarkIcon className="w-3 h-3 text-red-500 fill-red-500/20" />
                                        <span>Стр. {b.pageIndex + 1}</span>
                                    </div>
                                    <p className="text-[9px] text-white/30 truncate">Глава {b.chapterIndex + 1}</p>
                                </button>
                            ))}
                        </div>
                    )}
                </section>

                {/* Notes Section */}
                <section>
                    <h4 className="text-[10px] font-bold text-white/30 uppercase tracking-widest mb-4">{t.notes}</h4>
                    {notes.length === 0 ? (
                        <p className="text-[11px] text-white/20 italic">{t.noNotes}</p>
                    ) : (
                        <div className="space-y-4">
                            {notes.map(note => (
                                <div key={note.id} className="p-3.5 bg-white/5 rounded-2xl border border-white/5 group relative">
                                    <div className="flex justify-between items-start mb-2">
                                        <p className="text-[9px] text-white/20 uppercase font-bold tracking-tighter">Стр. {note.pageIndex + 1}</p>
                                        <button onClick={() => onDeleteNote(note.id)} className="opacity-0 group-hover:opacity-100 p-1 text-red-500/50 hover:text-red-500 transition-all">
                                            <Trash2 className="w-3 h-3" />
                                        </button>
                                    </div>
                                    <p className="text-[11px] text-white/60 italic line-clamp-2 mb-2 border-l-2 border-purple-500/30 pl-2 leading-relaxed">
                                        "{note.text}"
                                    </p>
                                    <p className="text-[13px] text-white/90 font-medium leading-relaxed">{note.description}</p>
                                </div>
                            ))}
                        </div>
                    )}
                </section>
            </div>
        </div>
    )
}
