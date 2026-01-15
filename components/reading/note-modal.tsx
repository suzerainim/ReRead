import React from "react"
import { X } from "lucide-react"
import { Button } from "@/components/ui/button"

interface NoteModalProps {
    isOpen: boolean
    onClose: () => void
    onSave: () => void
    selectedText: string
    noteDescription: string
    setNoteDescription: (val: string) => void
}

export function NoteModal({
    isOpen,
    onClose,
    onSave,
    selectedText,
    noteDescription,
    setNoteDescription
}: NoteModalProps) {
    if (!isOpen) return null

    return (
        <div className="fixed inset-0 z-120 flex items-center justify-center p-4 bg-black/60 backdrop-blur-md animate-in fade-in duration-300">
            <div className="bg-[#1c1c1e] border border-white/10 w-full max-w-md rounded-3xl shadow-3xl overflow-hidden scale-100 animate-in zoom-in-95 duration-300">
                <div className="p-4 border-b border-white/5 flex items-center justify-between">
                    <span className="text-[10px] font-bold text-white/40 uppercase">Новая заметка</span>
                    <Button variant="ghost" size="icon" className="h-7 w-7 rounded-full" onClick={onClose}>
                        <X className="w-4 h-4 text-white/60" />
                    </Button>
                </div>
                <div className="p-6 space-y-4">
                    <div className="bg-white/5 p-3 rounded-xl border border-white/5 text-xs text-white/60 italic leading-relaxed">
                        "{selectedText}"
                    </div>
                    <textarea
                        className="w-full bg-white/5 border border-white/10 rounded-xl p-3 text-sm text-white min-h-24 outline-none focus:ring-1 focus:ring-purple-500/50 resize-none"
                        placeholder="Ваши мысли..."
                        value={noteDescription}
                        onChange={(e) => setNoteDescription(e.target.value)}
                        autoFocus
                    />
                    <div className="flex gap-2">
                        <Button variant="ghost" className="flex-1 h-10 rounded-xl" onClick={onClose}>Отмена</Button>
                        <Button className="flex-1 bg-purple-600 hover:bg-purple-500 h-10 rounded-xl text-white" onClick={onSave}>Сохранить</Button>
                    </div>
                </div>
            </div>
        </div>
    )
}
