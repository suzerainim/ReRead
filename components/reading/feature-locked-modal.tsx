import React from "react"
import { Sparkles } from "lucide-react"
import { Button } from "@/components/ui/button"

interface FeatureLockedModalProps {
    isOpen: boolean
    onClose: () => void
}

export function FeatureLockedModal({ isOpen, onClose }: FeatureLockedModalProps) {
    if (!isOpen) return null

    return (
        <div className="fixed inset-0 z-150 flex items-center justify-center p-4 bg-black/60 backdrop-blur-md animate-in fade-in duration-300">
            <div className="bg-[#1c1c1e] border border-white/10 w-full max-w-sm rounded-3xl p-8 text-center space-y-6 scale-100 animate-in zoom-in-95 duration-300">
                <div className="w-16 h-16 bg-amber-500/10 rounded-full flex items-center justify-center mx-auto">
                    <Sparkles className="w-8 h-8 text-amber-500" />
                </div>
                <div className="space-y-2">
                    <h3 className="text-xl font-bold text-white">Пробный период истёк</h3>
                    <p className="text-sm text-white/60">Для использования AI-функций необходимо приобрести полную версию.</p>
                </div>
                <Button onClick={onClose} className="w-full bg-amber-600 hover:bg-amber-500 py-6 rounded-2xl font-bold">
                    Понятно
                </Button>
            </div>
        </div>
    )
}
