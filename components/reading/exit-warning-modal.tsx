import React from "react"
import { Clock } from "lucide-react"
import { Button } from "@/components/ui/button"

interface ExitWarningModalProps {
    isOpen: boolean
    onClose: () => void
    onStay: () => void
    dailyGoalMinutes: number
    sessionSeconds: number
}

export function ExitWarningModal({
    isOpen,
    onClose,
    onStay,
    dailyGoalMinutes,
    sessionSeconds
}: ExitWarningModalProps) {
    if (!isOpen) return null

    return (
        <div className="fixed inset-0 z-200 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-in fade-in duration-300">
            <div className="bg-[#1c1c1e] border border-white/10 rounded-3xl p-8 max-w-sm w-full shadow-3xl text-center space-y-6 scale-100 animate-in zoom-in-95 duration-300">
                <div className="w-16 h-16 rounded-2xl bg-amber-500/10 flex items-center justify-center mx-auto">
                    <Clock className="w-8 h-8 text-amber-500" />
                </div>
                <div className="space-y-2">
                    <h3 className="text-xl font-bold text-white">Вы уже уходите?</h3>
                    <p className="text-sm text-white/60">
                        Ваша цель на сегодня — {dailyGoalMinutes} мин.
                        Вы прочитали только {Math.floor(sessionSeconds / 60)} мин.
                    </p>
                </div>
                <div className="grid grid-cols-1 gap-2">
                    <Button
                        className="w-full bg-blue-600 hover:bg-blue-500 rounded-xl h-11 font-bold"
                        onClick={onStay}
                    >
                        Продолжить чтение
                    </Button>
                    <Button
                        variant="ghost"
                        className="w-full text-white/40 hover:text-white rounded-xl h-11"
                        onClick={onClose}
                    >
                        Всё равно выйти
                    </Button>
                </div>
            </div>
        </div>
    )
}
