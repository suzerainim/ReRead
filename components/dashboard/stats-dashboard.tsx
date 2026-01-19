"use client"

import { useMemo, useState, useEffect, useRef } from "react"
import {
    Flame,
    Clock,
    BookOpen,
    Trophy,
    Zap,
    ChevronRight,
    Target
} from "lucide-react"

interface StatsDashboardProps {
    books: any[]
    onClose: () => void
}

export function StatsDashboard({ books, onClose }: StatsDashboardProps) {
    const [timeframe, setTimeframe] = useState<"week" | "month">("week")

    // Real data from localStorage
    const readingHistory = useMemo(() => {
        if (typeof window === 'undefined') return []
        return JSON.parse(localStorage.getItem("reading_history") || "[]")
    }, [])

    const activityData = useMemo(() => {
        const now = new Date()
        const days = timeframe === "week" ? 7 : 30
        const dataMap: Record<string, number> = {}

        // Initialize empty days
        for (let i = 0; i < days; i++) {
            const date = new Date(now)
            date.setDate(date.getDate() - i)
            const key = timeframe === "week"
                ? date.toLocaleDateString('ru-RU', { weekday: 'short' })
                : date.toLocaleDateString('ru-RU', { day: 'numeric', month: 'short' })
            dataMap[key] = 0
        }

        // Fill with real data
        readingHistory.forEach((s: any) => {
            const sDate = new Date(s.timestamp)
            const diffDays = Math.floor((now.getTime() - sDate.getTime()) / (1000 * 60 * 60 * 24))
            if (diffDays < days) {
                const key = timeframe === "week"
                    ? sDate.toLocaleDateString('ru-RU', { weekday: 'short' })
                    : sDate.toLocaleDateString('ru-RU', { day: 'numeric', month: 'short' })
                dataMap[key] = (dataMap[key] || 0) + (s.duration / 60)
            }
        })

        return Object.entries(dataMap).map(([day, minutes]) => ({
            day,
            minutes: Math.round(minutes)
        })).reverse()
    }, [readingHistory, timeframe])

    const totalMinutes = useMemo(() => {
        return readingHistory.reduce((acc: number, s: any) => acc + s.duration, 0) / 60
    }, [readingHistory])

    const booksInProgress = books.filter(b => {
        const p = b.reading_progress?.[0]
        return p && p.current_page > 0 && !p.completed
    })

    const booksCompleted = books.filter(b => b.reading_progress?.[0]?.completed).length

    // Speed calculation (rough estimate based on recent sessions)
    const readingSpeed = 250 // Words per minute (default)

    const stats = [
        {
            label: "Время чтения",
            value: `${Math.round(totalMinutes)} мин`,
            icon: Clock,
            color: "text-blue-400",
            bg: "bg-blue-500/10",
            detail: "Всего минут"
        },
        {
            label: "Текущая серия",
            value: "1 день",
            icon: Flame,
            color: "text-orange-500",
            bg: "bg-orange-500/10",
            detail: "Дней к ряду"
        },
        {
            label: "В процессе",
            value: booksInProgress.length,
            icon: BookOpen,
            color: "text-purple-400",
            bg: "bg-purple-500/10",
            detail: "Активные книги"
        },
        {
            label: "Завершено",
            value: booksCompleted,
            icon: Trophy,
            color: "text-yellow-500",
            bg: "bg-yellow-500/10",
            detail: "Победы над текстом"
        }
    ]

    // Simple bar chart with CSS
    const maxMinutes = Math.max(...activityData.map(d => d.minutes), 1)

    return (
        <div className="flex flex-col gap-8 pb-20 animate-in fade-in slide-in-from-bottom-4 duration-700">
            {/* Header Cards */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                {stats.map((s, i) => (
                    <div key={i} className="relative group overflow-hidden bg-[#18181b] border border-white/5 rounded-3xl p-6 transition-all hover:bg-[#1c1c1f] hover:border-white/10">
                        <div className={`absolute -right-4 -top-4 w-24 h-24 blur-3xl opacity-10 group-hover:opacity-20 transition-opacity ${s.bg}`} />
                        <div className="flex items-center justify-between mb-4 relative z-10">
                            <div className={`p-3 rounded-2xl ${s.bg} ${s.color}`}>
                                <s.icon className="w-5 h-5" />
                            </div>
                            <span className="text-[10px] font-bold uppercase tracking-widest text-white/20">{s.label}</span>
                        </div>
                        <div className="space-y-1 relative z-10">
                            <h3 className="text-2xl font-bold text-white tracking-tight">{s.value}</h3>
                            <p className="text-xs text-white/40">{s.detail}</p>
                        </div>
                    </div>
                ))}
            </div>

            {/* Main Charts Row */}
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                {/* Activity Chart - CSS-based */}
                <div className="lg:col-span-2 bg-[#18181b] border border-white/5 rounded-3xl p-4 sm:p-8 flex flex-col gap-6">
                    <div className="flex items-center justify-between">
                        <div>
                            <h3 className="text-lg font-bold text-white tracking-tight">Активность чтения</h3>
                            <p className="text-sm text-white/40">Минут за период</p>
                        </div>
                        <div className="flex bg-white/5 p-1 rounded-xl">
                            <button onClick={() => setTimeframe("week")} className={`px-3 py-1.5 text-[10px] font-bold uppercase rounded-lg transition-all ${timeframe === "week" ? "bg-blue-500 text-white shadow-lg" : "text-white/40 hover:text-white"}`}>Неделя</button>
                            <button onClick={() => setTimeframe("month")} className={`px-3 py-1.5 text-[10px] font-bold uppercase rounded-lg transition-all ${timeframe === "month" ? "bg-blue-500 text-white shadow-lg" : "text-white/40 hover:text-white"}`}>Месяц</button>
                        </div>
                    </div>

                    {/* CSS Bar Chart */}
                    <div className="h-64 w-full flex items-end gap-2 mt-4 px-2">
                        {activityData.map((item, i) => {
                            const height = (item.minutes / maxMinutes) * 100
                            return (
                                <div key={i} className="flex-1 flex flex-col items-center gap-2 group">
                                    <div className="relative w-full flex flex-col justify-end h-full">
                                        <div
                                            className="w-full rounded-t-lg bg-gradient-to-t from-blue-600 to-blue-400 transition-all duration-500 hover:from-blue-500 hover:to-blue-300 cursor-pointer"
                                            style={{ height: `${height}%`, minHeight: item.minutes > 0 ? '4px' : '0' }}
                                            title={`${item.day}: ${item.minutes} мин`}
                                        />
                                        {/* Tooltip on hover */}
                                        <div className="absolute bottom-full left-1/2 -translate-x-1/2 mb-2 px-2 py-1 bg-[#1c1c1e] border border-white/10 rounded-lg text-[10px] text-white whitespace-nowrap opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none">
                                            {item.minutes} мин
                                        </div>
                                    </div>
                                    <span className="text-[9px] text-white/30 font-medium">{item.day.slice(0, 2)}</span>
                                </div>
                            )
                        })}
                    </div>
                </div>

                {/* Activity Heatmap Grid */}
                <div className="bg-[#18181b] border border-white/5 rounded-3xl p-4 sm:p-8 flex flex-col gap-6">
                    <div>
                        <h3 className="text-lg font-bold text-white tracking-tight">Тепловая карта</h3>
                        <p className="text-sm text-white/40">Интенсивность по дням</p>
                    </div>

                    <div className="grid grid-cols-7 gap-1.5">
                        {Array.from({ length: 35 }).map((_, i) => {
                            const date = new Date()
                            date.setDate(date.getDate() - (34 - i))
                            const daySessions = readingHistory.filter((s: any) =>
                                new Date(s.timestamp).toDateString() === date.toDateString()
                            )
                            const intensity = daySessions.reduce((acc: number, s: any) => acc + s.duration, 0)
                            const level = intensity === 0 ? 0 : intensity < 600 ? 1 : intensity < 1800 ? 2 : 3

                            return (
                                <div
                                    key={i}
                                    className={`
                                        aspect-square rounded-[3px] transition-all duration-500
                                        ${level === 0 ? 'bg-white/5' :
                                            level === 1 ? 'bg-blue-900/40 shadow-[0_0_8px_rgba(30,58,138,0.2)]' :
                                                level === 2 ? 'bg-blue-600/60 shadow-[0_0_12px_rgba(59,130,246,0.3)]' :
                                                    'bg-blue-400 shadow-[0_0_15px_rgba(96,165,250,0.5)]'}
                                    `}
                                    title={`${date.toLocaleDateString()}: ${Math.round(intensity / 60)} мин`}
                                />
                            )
                        })}
                    </div>

                    <div className="mt-auto flex items-center justify-between text-[10px] text-white/40 font-bold uppercase tracking-widest">
                        <span>Меньше</span>
                        <div className="flex gap-1">
                            <div className="w-3 h-3 rounded-[2px] bg-white/5" />
                            <div className="w-3 h-3 rounded-[2px] bg-blue-900/40 " />
                            <div className="w-3 h-3 rounded-[2px] bg-blue-600/60" />
                            <div className="w-3 h-3 rounded-[2px] bg-blue-400" />
                        </div>
                        <span>Больше</span>
                    </div>
                </div>
            </div>

            {/* Prediction and Active Books */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                <div className="bg-linear-to-br from-[#1c1c1e] to-blue-600/10 border border-white/5 rounded-3xl p-8 group">
                    <h3 className="text-xl font-black text-white mb-6 uppercase tracking-tighter italic">Прогноз завершения</h3>
                    <div className="space-y-4">
                        {booksInProgress.length > 0 ? booksInProgress.slice(0, 3).map((book, i) => {
                            const prog = book.reading_progress?.[0]
                            const remainingPages = book.total_pages - (prog?.current_page || 0)
                            const estMin = Math.round((remainingPages * 250) / readingSpeed)

                            return (
                                <div key={i} className="flex items-center justify-between p-4 rounded-2xl bg-white/5 border border-white/5 hover:bg-white/10 transition-all">
                                    <div className="min-w-0 pr-4">
                                        <h4 className="font-bold text-white truncate text-sm">{book.title}</h4>
                                        <p className="text-[10px] text-blue-400 font-black uppercase tracking-widest mt-1">Осталось ~{estMin} мин</p>
                                    </div>
                                    <div className="text-right shrink-0">
                                        <div className="text-[10px] font-bold text-white/30 uppercase mb-1">Закончите</div>
                                        <div className="text-sm font-black text-white">
                                            {estMin > 60 ? `${Math.floor(estMin / 60)}ч ${estMin % 60}м` : `${estMin} мин`}
                                        </div>
                                    </div>
                                </div>
                            )
                        }) : (
                            <p className="text-sm text-white/30 py-4 italic">Нет активных книг для прогноза</p>
                        )}
                    </div>
                </div>

                <div className="bg-[#18181b] border border-white/5 rounded-3xl p-4 sm:p-8 flex items-center gap-4 sm:gap-8 relative overflow-hidden group">
                    <div className="relative z-10 w-24 h-24 sm:w-32 sm:h-32 shrink-0 rounded-full border-8 border-white/5 border-t-blue-500 flex items-center justify-center">
                        <div className="text-center">
                            <span className="block text-2xl font-black text-white">{Math.round((booksCompleted / (books.length || 1)) * 100)}%</span>
                            <span className="text-[9px] text-white/30 uppercase font-bold tracking-tighter">Успех</span>
                        </div>
                        <div className="absolute inset-0 bg-blue-500/10 blur-2xl opacity-0 group-hover:opacity-100 transition-opacity" />
                    </div>
                    <div className="relative z-10 space-y-3">
                        <h3 className="text-lg font-bold text-white tracking-tight">Библиотечный индекс</h3>
                        <p className="text-sm text-white/40 leading-relaxed">
                            Ваш показатель завершенности книг. {booksCompleted > 5 ? "Отличный результат, так держать!" : "Чтение расширяет горизонты, найдите время для следующей главы."}
                        </p>
                        <div className="flex gap-2">
                            <div className="px-2 py-1 rounded bg-blue-500/10 border border-blue-500/20 text-[9px] font-black text-blue-400 uppercase tracking-widest">Premium Stats</div>
                            <div className="px-2 py-1 rounded bg-white/5 border border-white/5 text-[9px] font-black text-white/30 uppercase tracking-widest">Active</div>
                        </div>
                    </div>
                </div>
            </div>

            {/* Vocabulary Section */}
            <div className="bg-[#18181b] border border-white/5 rounded-3xl p-4 sm:p-8">
                <div className="flex items-center justify-between mb-8">
                    <div>
                        <h3 className="text-xl font-black text-white uppercase tracking-tighter italic">Мой словарь</h3>
                        <p className="text-sm text-white/40">Сохраненные слова и термины</p>
                    </div>
                    <div className="px-3 py-1 rounded-full bg-blue-500/10 border border-blue-500/20 text-[10px] font-black text-blue-400 uppercase tracking-widest">
                        {JSON.parse(typeof window !== 'undefined' ? localStorage.getItem("saved_words") || "[]" : "[]").length} слов
                    </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
                    {JSON.parse(typeof window !== 'undefined' ? localStorage.getItem("saved_words") || "[]" : "[]").slice(-6).reverse().map((item: any, i: number) => (
                        <div key={i} className="group p-5 rounded-2xl bg-white/2 border border-white/5 hover:bg-white/5 hover:border-blue-500/30 transition-all">
                            <div className="flex items-start justify-between mb-3">
                                <h4 className="font-black text-white text-lg tracking-tight group-hover:text-blue-400 transition-colors">{item.word}</h4>
                                <span className="text-[9px] font-bold text-white/20 uppercase">{new Date(item.timestamp).toLocaleDateString()}</span>
                            </div>
                            <p className="text-xs text-white/50 leading-relaxed line-clamp-3 italic mb-4">
                                {item.definition}
                            </p>
                            <div className="flex items-center gap-2 opacity-0 group-hover:opacity-100 transition-opacity">
                                <div className="text-[10px] font-black text-white/30 truncate uppercase tracking-widest">из: {item.bookTitle}</div>
                            </div>
                        </div>
                    ))}
                    {JSON.parse(typeof window !== 'undefined' ? localStorage.getItem("saved_words") || "[]" : "[]").length === 0 && (
                        <div className="col-span-full py-12 text-center border-2 border-dashed border-white/5 rounded-3xl">
                            <p className="text-sm text-white/20 italic font-medium">Ваш словарь пока пуст. Выделяйте слова при чтении, чтобы сохранить их здесь.</p>
                        </div>
                    )}
                </div>
            </div>
        </div>
    )
}
