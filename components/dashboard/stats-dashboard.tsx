"use client"

import { useMemo, useState } from "react"
import {
    AreaChart,
    Area,
    XAxis,
    YAxis,
    CartesianGrid,
    Tooltip,
    ResponsiveContainer
} from "recharts"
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

    // Dynamic data based on timeframe
    const activityData = useMemo(() => {
        if (timeframe === "week") {
            return [
                { day: "Пн", minutes: 45 },
                { day: "Вт", minutes: 30 },
                { day: "Ср", minutes: 65 },
                { day: "Чт", minutes: 20 },
                { day: "Пт", minutes: 80 },
                { day: "Сб", minutes: 120 },
                { day: "Вс", minutes: 95 },
            ]
        } else {
            return [
                { day: "1н", minutes: 450 },
                { day: "2н", minutes: 320 },
                { day: "3н", minutes: 580 },
                { day: "4н", minutes: 710 },
            ]
        }
    }, [timeframe])

    const totalMinutes = useMemo(() => {
        return books.reduce((acc, b) => acc + (b.reading_progress?.[0]?.total_read_time || 0), 0) / 60
    }, [books])

    const booksInProgress = books.filter(b => {
        const p = b.reading_progress?.[0]
        return p && p.current_page > 0 && !p.completed
    }).length

    const booksCompleted = books.filter(b => b.reading_progress?.[0]?.completed).length

    const stats = [
        {
            label: "Время чтения",
            value: `${Math.round(totalMinutes)} мин`,
            icon: Clock,
            color: "text-blue-400",
            bg: "bg-blue-500/10",
            detail: "За все время"
        },
        {
            label: "Текущая серия",
            value: "5 дней",
            icon: Flame,
            color: "text-orange-500",
            bg: "bg-orange-500/10",
            detail: "Личный рекорд: 12"
        },
        {
            label: "В процессе",
            value: booksInProgress,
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
            detail: "Цель на год: 24"
        }
    ]

    return (
        <div className="flex flex-col gap-8 pb-20 animate-in fade-in slide-in-from-bottom-4 duration-700">
            {/* Header Cards */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                {stats.map((s, i) => (
                    <div key={i} className="relative group overflow-hidden bg-white/5 border border-white/5 rounded-3xl p-6 transition-all hover:bg-white/8 hover:border-white/10">
                        <div className={`absolute -right-4 -top-4 w-24 h-24 blur-3xl opacity-10 group-hover:opacity-20 transition-opacity ${s.bg}`} />

                        <div className="flex items-center justify-between mb-4">
                            <div className={`p-3 rounded-2xl ${s.bg} ${s.color}`}>
                                <s.icon className="w-5 h-5" />
                            </div>
                            <span className="text-[10px] font-bold uppercase tracking-widest text-white/20">{s.label}</span>
                        </div>

                        <div className="space-y-1">
                            <h3 className="text-2xl font-bold text-white tracking-tight">{s.value}</h3>
                            <p className="text-xs text-white/40">{s.detail}</p>
                        </div>
                    </div>
                ))}
            </div>

            {/* Main Charts Row */}
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                {/* Activity Chart */}
                <div className="lg:col-span-2 bg-white/5 border border-white/5 rounded-3xl p-8 flex flex-col gap-6">
                    <div className="flex items-center justify-between">
                        <div>
                            <h3 className="text-lg font-bold text-white tracking-tight">Активность чтения</h3>
                            <p className="text-sm text-white/40">Минут за выбранный период</p>
                        </div>
                        <div className="flex bg-white/5 p-1 rounded-xl">
                            <button
                                onClick={() => setTimeframe("week")}
                                className={`px-3 py-1.5 text-[10px] font-bold uppercase rounded-lg transition-all ${timeframe === "week" ? "bg-blue-500 text-white shadow-lg" : "text-white/40 hover:text-white"}`}
                            >
                                Неделя
                            </button>
                            <button
                                onClick={() => setTimeframe("month")}
                                className={`px-3 py-1.5 text-[10px] font-bold uppercase rounded-lg transition-all ${timeframe === "month" ? "bg-blue-500 text-white shadow-lg" : "text-white/40 hover:text-white"}`}
                            >
                                Месяц
                            </button>
                        </div>
                    </div>

                    <div className="h-75 w-full mt-4">
                        <ResponsiveContainer width="100%" height="100%">
                            <AreaChart data={activityData}>
                                <defs>
                                    <linearGradient id="colorMin" x1="0" y1="0" x2="0" y2="1">
                                        <stop offset="5%" stopColor="#3b82f6" stopOpacity={0.3} />
                                        <stop offset="95%" stopColor="#3b82f6" stopOpacity={0} />
                                    </linearGradient>
                                </defs>
                                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="rgba(255,255,255,0.05)" />
                                <XAxis
                                    dataKey="day"
                                    axisLine={false}
                                    tickLine={false}
                                    tick={{ fill: 'rgba(255,255,255,0.3)', fontSize: 12 }}
                                    dy={10}
                                />
                                <YAxis hide />
                                <Tooltip
                                    contentStyle={{
                                        backgroundColor: '#1c1c1e',
                                        borderRadius: '16px',
                                        border: '1px solid rgba(255,255,255,0.1)',
                                        boxShadow: '0 20px 40px rgba(0,0,0,0.4)',
                                        fontSize: '12px',
                                        color: '#fff'
                                    }}
                                    itemStyle={{ color: '#3b82f6' }}
                                    cursor={{ stroke: 'rgba(59,130,246,0.2)', strokeWidth: 2 }}
                                />
                                <Area
                                    type="monotone"
                                    dataKey="minutes"
                                    stroke="#3b82f6"
                                    strokeWidth={4}
                                    fillOpacity={1}
                                    fill="url(#colorMin)"
                                    animationDuration={1000}
                                />
                            </AreaChart>
                        </ResponsiveContainer>
                    </div>
                </div>

                {/* Goals & Progress */}
                <div className="bg-white/5 border border-white/5 rounded-3xl p-8 flex flex-col gap-8 relative overflow-hidden group">
                    <div className="relative z-10">
                        <div className="flex items-center gap-3 mb-6">
                            <div className="p-2.5 rounded-xl bg-purple-500/20 text-purple-400">
                                <Target className="w-5 h-5" />
                            </div>
                            <h3 className="text-lg font-bold text-white tracking-tight">Цели</h3>
                        </div>

                        <div className="space-y-8">
                            <div className="space-y-3">
                                <div className="flex justify-between text-sm">
                                    <span className="text-white/60">Книг прочитано</span>
                                    <span className="text-white font-mono">12 / 24</span>
                                </div>
                                <div className="h-2 w-full bg-white/5 rounded-full overflow-hidden">
                                    <div className="h-full bg-linear-to-r from-blue-500 to-purple-500 w-1/2 rounded-full relative">
                                        <div className="absolute inset-0 bg-white/20 animate-pulse" />
                                    </div>
                                </div>
                            </div>

                            <div className="space-y-3">
                                <div className="flex justify-between text-sm">
                                    <span className="text-white/60">Минут сегодня</span>
                                    <span className="text-white font-mono">95 / 60</span>
                                </div>
                                <div className="h-2 w-full bg-white/5 rounded-full overflow-hidden">
                                    <div className="h-full bg-linear-to-r from-orange-500 to-rose-500 w-full rounded-full" />
                                </div>
                            </div>

                            <div className="pt-4 mt-4 border-t border-white/5">
                                <button
                                    onClick={() => alert("Функция настройки целей будет доступна в следующем обновлении!")}
                                    className="w-full py-3 rounded-2xl bg-white/5 hover:bg-white/10 active:scale-95 text-white text-xs font-bold uppercase tracking-widest transition-all flex items-center justify-center gap-2 border border-white/5 group-hover:border-purple-500/30"
                                >
                                    Настроить цели
                                    <ChevronRight className="w-3 h-3 text-white/40 group-hover:text-purple-400 transition-colors" />
                                </button>
                            </div>
                        </div>
                    </div>

                    <div className="absolute -bottom-10 -right-10 w-40 h-40 bg-purple-500/10 blur-3xl opacity-0 group-hover:opacity-100 transition-opacity" />
                </div>
            </div>

            {/* Speed & Comparison */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                <div className="bg-linear-to-br from-blue-600/20 to-purple-600/20 border border-white/5 rounded-3xl p-8">
                    <div className="flex items-start justify-between">
                        <div className="space-y-2">
                            <h3 className="text-xl font-bold text-white">Средняя скорость</h3>
                            <p className="text-sm text-blue-300/60">Вы читаете быстрее 85% пользователей</p>
                        </div>
                        <div className="p-4 rounded-3xl bg-blue-500 shadow-[0_0_30px_rgba(59,130,246,0.5)]">
                            <Zap className="w-6 h-6 text-white fill-current" />
                        </div>
                    </div>

                    <div className="mt-8 flex items-end gap-3">
                        <span className="text-5xl font-black text-white tracking-tighter">285</span>
                        <span className="text-sm text-white/40 mb-2 font-medium"> слов в минуту</span>
                    </div>
                </div>

                <div className="bg-[#121214] border border-white/5 rounded-3xl p-8 flex items-center gap-8 group">
                    <div className="w-32 h-32 shrink-0 rounded-full border-8 border-white/5 border-t-green-500 flex items-center justify-center relative">
                        <div className="text-center">
                            <span className="block text-2xl font-bold text-white">72%</span>
                            <span className="text-[10px] text-white/30 uppercase font-black">Польза</span>
                        </div>
                        <div className="absolute inset-0 bg-green-500/10 blur-xl opacity-0 group-hover:opacity-100 transition-opacity rounded-full" />
                    </div>
                    <div className="space-y-2">
                        <h3 className="text-lg font-bold text-white">Индекс глубины</h3>
                        <p className="text-sm text-white/40 leading-relaxed">
                            Основан на количестве заметок и успешном прохождении тестов.
                        </p>
                    </div>
                </div>
            </div>
        </div>
    )
}
