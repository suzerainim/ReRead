"use client"

import React from "react"
import { useSettings } from "@/hooks/use-settings"
import { translations } from "@/lib/translations"
import { Button } from "@/components/ui/button"
import { Label } from "@/components/ui/label"
import { Slider } from "@/components/ui/slider"
import { Switch } from "@/components/ui/switch"
import { Input } from "@/components/ui/input"
import {
    Dialog,
    DialogContent,
    DialogHeader,
    DialogTitle,
    DialogDescription,
} from "@/components/ui/dialog"
import {
    Tabs,
    TabsContent,
    TabsList,
    TabsTrigger,
} from "@/components/ui/tabs"
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from "@/components/ui/select"
import {
    Settings, X, Type, AlignJustify, Palette, Clock, Bot, Keyboard, Activity, Info, Zap, Globe, Sparkles, Key
} from "lucide-react"

interface UnifiedSettingsDialogProps {
    isOpen: boolean
    onClose: () => void
    sessionSeconds?: number
    totalSeconds?: number
}

function HotkeyInput({
    label,
    value,
    onChange,
}: {
    label: string
    value: string
    onChange: (key: string) => void
}) {
    const [isRecording, setIsRecording] = React.useState(false)

    React.useEffect(() => {
        if (!isRecording) return
        const handleKeyDown = (e: KeyboardEvent) => {
            e.preventDefault()
            e.stopPropagation()
            onChange(e.key)
            setIsRecording(false)
        }
        window.addEventListener("keydown", handleKeyDown)
        return () => window.removeEventListener("keydown", handleKeyDown)
    }, [isRecording, onChange])

    const displayValue = () => {
        if (value === "ArrowRight") return "→"
        if (value === "ArrowLeft") return "←"
        if (value === "ArrowUp") return "↑"
        if (value === "ArrowDown") return "↓"
        if (value === " ") return "Space"
        return value.toUpperCase()
    }

    return (
        <div className="flex items-center justify-between p-2 rounded-lg bg-muted/10 border border-white/5">
            <span className="text-[10px] text-zinc-500 uppercase tracking-wider font-medium">{label}</span>
            <button
                onClick={() => setIsRecording(true)}
                className={`px-3 py-1 rounded text-[10px] font-mono min-w-16 transition-all border ${isRecording ? "bg-blue-600 text-white border-blue-500 animate-pulse" : "bg-zinc-800 border-zinc-700 hover:border-blue-500/50 text-zinc-300"}`}
            >
                {isRecording ? "..." : displayValue()}
            </button>
        </div>
    )
}

export function UnifiedSettingsDialog({ isOpen, onClose, sessionSeconds = 0, totalSeconds = 0 }: UnifiedSettingsDialogProps) {
    const { settings, updateSettings } = useSettings()
    const t = translations[settings.language].settings
    const uiT = translations[settings.language].reader

    const formatTime = (sec: number) => {
        const h = Math.floor(sec / 3600)
        const m = Math.floor((sec % 3600) / 60)
        return h > 0 ? `${h}h ${m}m` : `${m}m`
    }

    const goalProgress = Math.min(100, (sessionSeconds / (settings.dailyGoalMinutes * 60)) * 100)

    return (
        <Dialog open={isOpen} onOpenChange={(open) => !open && onClose()}>
            <DialogContent className="max-w-xl w-[95%] p-0 bg-[#0A0A0B] border-white/10 text-zinc-100 shadow-2xl overflow-hidden rounded-3xl">
                <DialogHeader className="px-6 py-4 border-b border-white/5 bg-[#0A0A0B]/80 backdrop-blur-md">
                    <div className="flex items-center justify-between">
                        <DialogTitle className="text-lg font-bold flex items-center gap-2">
                            <Settings className="w-5 h-5 text-blue-500" />
                            {t.title}
                        </DialogTitle>
                        <Button variant="ghost" size="icon" className="h-8 w-8 rounded-full hover:bg-white/10" onClick={onClose}>
                            <X className="w-4 h-4" />
                        </Button>
                    </div>
                </DialogHeader>

                <Tabs defaultValue="appearance" className="w-full">
                    <div className="px-6 py-2 border-b border-white/5 bg-[#0A0A0B]/50">
                        <TabsList className="bg-transparent gap-4 h-auto p-0 w-full justify-start overflow-x-auto no-scrollbar">
                            <TabsTrigger value="appearance" className="data-[state=active]:text-blue-400 data-[state=active]:bg-transparent border-b-2 border-transparent data-[state=active]:border-blue-500 rounded-none px-0 py-2 text-xs font-bold uppercase tracking-widest text-zinc-500">
                                <Palette className="w-3.5 h-3.5 mr-2" /> Оформление
                            </TabsTrigger>
                            <TabsTrigger value="intelligence" className="data-[state=active]:text-blue-400 data-[state=active]:bg-transparent border-b-2 border-transparent data-[state=active]:border-blue-500 rounded-none px-0 py-2 text-xs font-bold uppercase tracking-widest text-zinc-500">
                                <Bot className="w-3.5 h-3.5 mr-2" /> AI Ассистент
                            </TabsTrigger>
                            <TabsTrigger value="behavior" className="data-[state=active]:text-blue-400 data-[state=active]:bg-transparent border-b-2 border-transparent data-[state=active]:border-blue-500 rounded-none px-0 py-2 text-xs font-bold uppercase tracking-widest text-zinc-500">
                                <Zap className="w-3.5 h-3.5 mr-2" /> Поведение
                            </TabsTrigger>
                            <TabsTrigger value="stats" className="data-[state=active]:text-blue-400 data-[state=active]:bg-transparent border-b-2 border-transparent data-[state=active]:border-blue-500 rounded-none px-0 py-2 text-xs font-bold uppercase tracking-widest text-zinc-500">
                                <Activity className="w-3.5 h-3.5 mr-2" /> Статистика
                            </TabsTrigger>
                        </TabsList>
                    </div>

                    <div className="p-6 max-h-[60vh] overflow-y-auto custom-scrollbar">
                        <TabsContent value="appearance" className="m-0 space-y-6 animate-in fade-in duration-300">
                            {/* Font Styles */}
                            <div className="grid grid-cols-2 gap-6">
                                <div className="space-y-3">
                                    <Label className="text-[10px] font-bold text-zinc-500 uppercase flex items-center gap-2">
                                        <Type className="w-3 h-3" /> {t.fontSize}
                                        <span className="ml-auto text-blue-400">{settings.fontSize}px</span>
                                    </Label>
                                    <Slider value={[settings.fontSize]} onValueChange={([val]) => updateSettings({ fontSize: val })} min={12} max={48} step={1} />
                                </div>
                                <div className="space-y-3">
                                    <Label className="text-[10px] font-bold text-zinc-500 uppercase flex items-center gap-2">
                                        <AlignJustify className="w-3 h-3" /> {t.lineHeight}
                                        <span className="ml-auto text-blue-400">{settings.lineHeight}</span>
                                    </Label>
                                    <Slider value={[settings.lineHeight * 10]} onValueChange={([val]) => updateSettings({ lineHeight: val / 10 })} min={10} max={30} step={1} />
                                </div>
                            </div>

                            {/* Font Family */}
                            <div className="space-y-3">
                                <Label className="text-[10px] font-bold text-zinc-500 uppercase">{t.fontFamily}</Label>
                                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                                    {['serif', 'sans-serif', 'Georgia, serif', 'monospace'].map(f => (
                                        <Button key={f} variant="outline" size="sm" className={`h-8 text-xs ${settings.fontFamily === f ? 'bg-blue-600 border-blue-600 text-white' : 'bg-zinc-900 border-white/5'}`} onClick={() => updateSettings({ fontFamily: f })}>
                                            {f.split(',')[0]}
                                        </Button>
                                    ))}
                                </div>
                            </div>

                            {/* Themes */}
                            <div className="space-y-3">
                                <Label className="text-[10px] font-bold text-zinc-500 uppercase">{t.theme}</Label>
                                <div className="grid grid-cols-4 gap-2">
                                    {(['dark', 'light', 'sepia', 'night-plus'] as const).map(th => (
                                        <Button key={th} variant="outline" size="sm" className={`h-10 relative overflow-hidden flex flex-col items-center justify-center border-white/10 ${settings.theme === th ? 'ring-2 ring-blue-500' : ''}`}
                                            style={{ backgroundColor: th === 'dark' ? '#1a1a2e' : th === 'sepia' ? '#f4ecd8' : th === 'night-plus' ? '#050505' : '#fff' }}
                                            onClick={() => updateSettings({ theme: th })}>
                                            <span className="text-[9px] font-bold" style={{ color: th === 'dark' || th === 'night-plus' ? '#fff' : '#000' }}>{th}</span>
                                        </Button>
                                    ))}
                                </div>
                            </div>
                        </TabsContent>

                        <TabsContent value="intelligence" className="m-0 space-y-6 animate-in fade-in duration-300">
                            <div className="p-4 rounded-2xl bg-blue-500/5 border border-blue-500/20 flex gap-3">
                                <Info className="w-4 h-4 text-blue-400 shrink-0" />
                                <p className="text-[10px] text-zinc-400 leading-relaxed italic">
                                    Настройте AI для автоматического пересказа глав и ответов на вопросы. Данные хранятся только локально.
                                </p>
                            </div>

                            <div className="space-y-4">
                                <div className="grid gap-4 sm:grid-cols-2">
                                    <div className="space-y-2">
                                        <Label className="text-[10px] font-bold text-zinc-500 uppercase">Провайдер</Label>
                                        <Select value={settings.modelProvider} onValueChange={(val) => updateSettings({ modelProvider: val })}>
                                            <SelectTrigger className="bg-zinc-900 border-white/5 h-9 text-xs">
                                                <SelectValue />
                                            </SelectTrigger>
                                            <SelectContent className="bg-zinc-900 border-white/10 text-white">
                                                <SelectItem value="gemini">Google Gemini</SelectItem>
                                                <SelectItem value="openrouter">OpenRouter</SelectItem>
                                                <SelectItem value="local">Local WebLLM</SelectItem>
                                            </SelectContent>
                                        </Select>
                                    </div>
                                    <div className="space-y-2">
                                        <Label className="text-[10px] font-bold text-zinc-500 uppercase">API Key</Label>
                                        <div className="relative">
                                            <Input type="password" value={settings.apiKey} onChange={(e) => updateSettings({ apiKey: e.target.value })} className="bg-zinc-900 border-white/5 h-9 pr-8 text-xs" placeholder="sk-..." />
                                            <Key className="absolute right-2.5 top-2.5 w-3.5 h-3.5 text-zinc-600" />
                                        </div>
                                    </div>
                                </div>

                                <div className="flex items-center justify-between p-3 rounded-xl bg-white/5 border border-white/5">
                                    <div className="space-y-0.5">
                                        <Label className="text-xs font-bold">Авто-пересказ</Label>
                                        <p className="text-[9px] text-zinc-500">Генерировать summary при переходе к новой главе</p>
                                    </div>
                                    <Switch checked={settings.autoSummarize} onCheckedChange={(val) => updateSettings({ autoSummarize: val })} />
                                </div>
                            </div>
                        </TabsContent>

                        <TabsContent value="behavior" className="m-0 space-y-6 animate-in fade-in duration-300">
                            <div className="grid gap-3">
                                {[
                                    { id: 'scrollMode', label: 'FBReader Mode', desc: 'Бесконечный вертикальный скролл' },
                                    { id: 'twoColumns', label: 'Две колонки', desc: 'Разделение текста на две страницы' },
                                    { id: 'pageTurnAnimation', label: 'Анимация', desc: 'Эффект перелистывания страниц' },
                                    { id: 'showPerformance', label: 'Мониторинг', desc: 'Виджет FPS и использования RAM' },
                                ].map(item => (
                                    <div key={item.id} className="flex items-center justify-between p-3 rounded-xl bg-white/5 border border-white/5">
                                        <div className="space-y-0.5">
                                            <Label className="text-xs font-bold">{item.label}</Label>
                                            <p className="text-[9px] text-zinc-500">{item.desc}</p>
                                        </div>
                                        <Switch checked={(settings as any)[item.id]} onCheckedChange={(val) => updateSettings({ [item.id]: val })} />
                                    </div>
                                ))}
                            </div>

                            <div className="space-y-3">
                                <Label className="text-[10px] font-bold text-zinc-500 uppercase flex items-center gap-2">
                                    <Keyboard className="w-3 h-3" /> {t.hotkeys}
                                </Label>
                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                                    <HotkeyInput label="След. страница" value={settings.hotkeys.nextPage} onChange={(k) => updateSettings({ hotkeys: { ...settings.hotkeys, nextPage: k } })} />
                                    <HotkeyInput label="Пред. страница" value={settings.hotkeys.prevPage} onChange={(k) => updateSettings({ hotkeys: { ...settings.hotkeys, prevPage: k } })} />
                                </div>
                            </div>
                        </TabsContent>

                        <TabsContent value="stats" className="m-0 space-y-6 animate-in fade-in duration-300">
                            <div className="grid grid-cols-2 gap-4">
                                <div className="p-4 rounded-2xl bg-blue-500/5 border border-blue-500/10 space-y-2">
                                    <h4 className="text-[10px] font-bold text-blue-400 uppercase tracking-widest flex items-center gap-2">
                                        <Clock className="w-3 h-3" /> За сегодня
                                    </h4>
                                    <div className="text-2xl font-black">{formatTime(sessionSeconds)}</div>
                                    <div className="h-1 w-full bg-blue-500/10 rounded-full overflow-hidden mt-2">
                                        <div className="h-full bg-blue-500 shadow-[0_0_10px_rgba(59,130,246,0.5)]" style={{ width: `${goalProgress}%` }} />
                                    </div>
                                </div>
                                <div className="p-4 rounded-2xl bg-zinc-900/50 border border-white/5 space-y-2">
                                    <h4 className="text-[10px] font-bold text-zinc-500 uppercase tracking-widest flex items-center gap-2">
                                        <Activity className="w-3 h-3" /> Всего в книге
                                    </h4>
                                    <div className="text-2xl font-black text-zinc-300">{formatTime(totalSeconds)}</div>
                                </div>
                            </div>

                            <div className="space-y-4 p-5 rounded-2xl bg-zinc-900 border border-white/5">
                                <div className="flex items-center justify-between">
                                    <div className="space-y-0.5">
                                        <Label className="text-xs font-bold">Цель на день</Label>
                                        <p className="text-[9px] text-zinc-500">Минут чтения в день</p>
                                    </div>
                                    <span className="text-sm font-black text-blue-400">{settings.dailyGoalMinutes}m</span>
                                </div>
                                <Slider value={[settings.dailyGoalMinutes]} onValueChange={([v]) => updateSettings({ dailyGoalMinutes: v })} min={5} max={180} step={5} />
                            </div>

                            <div className="flex items-center justify-center pt-4">
                                <div className="flex items-center gap-2 px-4 py-2 rounded-full bg-zinc-900 border border-white/5 opacity-50">
                                    <Globe className="w-3.5 h-3.5" />
                                    <span className="text-[10px] font-bold uppercase tracking-widest">{settings.language}</span>
                                </div>
                            </div>
                        </TabsContent>
                    </div>
                </Tabs>
            </DialogContent>
        </Dialog>
    )
}
