"use client"

import { useState, useEffect } from "react"
import { Button } from "@/components/ui/button"
import { Label } from "@/components/ui/label"
import { Slider } from "@/components/ui/slider"
import { Switch } from "@/components/ui/switch"
import { X, Type, AlignJustify, Clock, Palette, FileText, Keyboard, Settings, Sparkles, Globe, Book, Activity, Search, Timer, Layout, MousePointer2, Zap } from "lucide-react"
import type { ReaderSettings } from "./reader"
import { Language, translations } from "@/lib/translations"
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription
} from "@/components/ui/dialog"

interface SettingsPanelProps {
  intervalMinutes: number
  onIntervalChange: (minutes: number) => void
  settings: ReaderSettings
  onSettingsChange: (settings: ReaderSettings) => void
  onClose: () => void
  trialDaysLeft: number
  sessionSeconds: number
  totalSeconds: number
  isOpen?: boolean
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
  const [isRecording, setIsRecording] = useState(false)

  useEffect(() => {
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
    <div className="flex items-center justify-between p-2 rounded-lg bg-muted/30 border border-border/50">
      <span className="text-[10px] text-muted-foreground uppercase tracking-wider font-medium">{label}</span>
      <button
        onClick={() => setIsRecording(true)}
        className={`
          px-2 py-1 rounded text-[10px] font-mono min-w-17.5 transition-all border
          ${isRecording
            ? "bg-primary text-primary-foreground border-primary animate-pulse shadow-lg shadow-primary/20"
            : "bg-background border-border hover:border-primary/50 text-foreground"
          }
        `}
      >
        {isRecording ? "Нажмите..." : displayValue()}
      </button>
    </div>
  )
}

export function SettingsPanel({
  intervalMinutes,
  onIntervalChange,
  settings,
  onSettingsChange,
  onClose,
  trialDaysLeft,
  sessionSeconds,
  totalSeconds,
  isOpen = true
}: SettingsPanelProps) {
  const t = translations[settings.language || "ru"].settings

  const formatTime = (sec: number) => {
    const h = Math.floor(sec / 3600)
    const m = Math.floor((sec % 3600) / 60)
    if (h > 0) return `${h}ч ${m}м`
    return `${m}м`
  }

  const goalProgress = Math.min(100, (sessionSeconds / (settings.dailyGoalMinutes * 60)) * 100)

  return (
    <Dialog open={isOpen} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-w-200 w-[95%] max-h-[90vh] overflow-y-auto bg-[#0A0A0B] border-white/10 text-zinc-100 p-0 shadow-2xl backdrop-blur-xl">
        <DialogHeader className="px-6 py-4 border-b border-white/5 sticky top-0 bg-[#0A0A0B]/95 backdrop-blur z-20">
          <div className="flex items-center justify-between">
            <DialogTitle className="text-lg font-bold flex items-center gap-2">
              <Settings className="w-5 h-5 text-blue-500" />
              {t.title}
            </DialogTitle>
            <Button variant="ghost" size="icon" className="h-8 w-8 text-white/40 hover:text-white rounded-full" onClick={onClose}>
              <X className="w-4 h-4" />
            </Button>
          </div>
          <DialogDescription className="text-zinc-500 text-xs">
            Настройте внешний вид и поведение читалки
          </DialogDescription>
        </DialogHeader>

        <div className="px-6 py-6 overflow-y-auto custom-scrollbar">
          <div className="max-w-3xl mx-auto space-y-8">
            {/* Statistics & Goals Dashboard */}
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="p-5 rounded-2xl bg-blue-500/5 border border-blue-500/10 space-y-4">
                <div className="flex items-center justify-between">
                  <h4 className="text-[10px] font-bold text-blue-400 uppercase tracking-widest flex items-center gap-2">
                    <Clock className="w-3 h-3" /> Статистика за сегодня
                  </h4>
                </div>
                <div className="flex items-baseline gap-2">
                  <span className="text-3xl font-black text-white">{formatTime(sessionSeconds)}</span>
                  <span className="text-xs text-blue-400/60 font-medium">/ {settings.dailyGoalMinutes}м цель</span>
                </div>
                <div className="space-y-2">
                  <div className="h-1.5 w-full bg-blue-500/10 rounded-full overflow-hidden">
                    <div
                      className="h-full bg-blue-500 shadow-[0_0_15px_rgba(59,130,246,0.5)] transition-all duration-1000"
                      style={{ width: `${goalProgress}%` }}
                    />
                  </div>
                  <div className="flex justify-between text-[9px] font-bold text-white/30 uppercase tracking-tighter">
                    <span>Прогресс {Math.round(goalProgress)}%</span>
                    {goalProgress >= 100 && <span className="text-green-400 flex items-center gap-1"><Sparkles className="w-2 h-2" /> Цель достигнута!</span>}
                  </div>
                </div>
              </div>

              <div className="p-5 rounded-2xl bg-white/5 border border-white/10 space-y-4 flex flex-col justify-center">
                <div className="space-y-1">
                  <h4 className="text-[10px] font-bold text-white/40 uppercase tracking-widest flex items-center gap-2">
                    <Book className="w-3 h-3" /> Всего в этой книге
                  </h4>
                  <div className="text-2xl font-black text-white">{formatTime(totalSeconds)}</div>
                  <p className="text-[10px] text-white/30 leading-tight">
                    Статистика обновляется в реальном времени пока вы читаете.
                  </p>
                </div>
              </div>
            </div>

            {/* Daily Goal Setting */}
            <div className="space-y-4 p-5 rounded-2xl bg-white/2 border border-white/5 hover:border-white/10 transition-colors">
              <div className="flex items-center justify-between">
                <div className="space-y-0.5">
                  <Label className="text-sm font-bold flex items-center gap-2">
                    Цель на день
                  </Label>
                  <p className="text-[10px] text-muted-foreground">Установите время, которое хотите проводить за чтением</p>
                </div>
                <span className="text-lg font-black text-blue-400">{settings.dailyGoalMinutes} мин</span>
              </div>
              <Slider
                value={[settings.dailyGoalMinutes]}
                onValueChange={([value]) => onSettingsChange({ ...settings, dailyGoalMinutes: value })}
                min={5}
                max={120}
                step={5}
                className="w-full"
              />
            </div>
            {/* Language Selector */}
            <div className="space-y-3">
              <div className="flex items-center gap-2">
                <Globe className="w-4 h-4 text-muted-foreground" />
                <Label className="text-xs">{t.language}</Label>
              </div>
              <div className="flex gap-2">
                {(["ru", "uk", "en"] as Language[]).map((lang) => (
                  <button
                    key={lang}
                    onClick={() => onSettingsChange({ ...settings, language: lang })}
                    className={`
                            flex-1 py-2 px-3 rounded-xl text-xs font-semibold transition-all border
                            ${settings.language === lang
                        ? "bg-blue-600/10 text-blue-400 border-blue-500/50"
                        : "bg-muted/30 border-border/50 hover:bg-muted/50 text-foreground"
                      }
                        `}
                  >
                    {lang === "ru" ? "Русский" : lang === "uk" ? "Українська" : "English"}
                  </button>
                ))}
              </div>
            </div>

            {/* Performance Widget Toggle */}
            <div className="flex items-center justify-between bg-white/3 p-3 rounded-xl border border-white/5 mb-4">
              <div className="flex items-center gap-2">
                <Activity className="w-4 h-4 text-muted-foreground" />
                <Label className="text-xs">Виджет производительности</Label>
              </div>
              <Switch
                checked={settings.showPerformance}
                onCheckedChange={(checked) => onSettingsChange({ ...settings, showPerformance: checked })}
              />
            </div>

            {/* Premium Banner */}
            <div className={`
                    p-4 rounded-2xl border flex items-center justify-between gap-4 transition-all
                    ${trialDaysLeft > 0
                ? "bg-blue-500/5 border-blue-500/10"
                : "bg-amber-500/10 border-amber-500/20 shadow-lg shadow-amber-500/5"
              }
                `}>
              <div className="space-y-1">
                <h4 className={`text-sm font-bold ${trialDaysLeft > 0 ? "text-blue-400" : "text-amber-500"}`}>
                  {trialDaysLeft > 0 ? "Пробный период" : "Бесплатная версия"}
                </h4>
                <p className="text-[10px] text-muted-foreground leading-relaxed max-w-xs">
                  {trialDaysLeft > 0
                    ? `У вас осталось ${trialDaysLeft} д. полного доступа ко всем AI-функциям. Попробуйте всё!`
                    : "Пробный период завершен. Часть AI-функций ограничена. Переходите на Премиум!"
                  }
                </p>
              </div>
              <Button size="sm" className={`
                    h-9 px-4 rounded-xl font-bold transition-all gap-2
                    ${trialDaysLeft > 0 ? "bg-blue-600 hover:bg-blue-700" : "bg-primary hover:scale-105"}
                    `}>
                <Sparkles className="w-3.5 h-3.5" />
                {trialDaysLeft > 0 ? "Продлить" : "Купить Премиум"}
              </Button>
            </div>

            <div className="grid gap-6 sm:grid-cols-2">
              {/* Размер шрифта */}
              <div className="space-y-3">
                <div className="flex items-center gap-2">
                  <Type className="w-4 h-4 text-muted-foreground" />
                  <Label className="text-xs">{t.fontSize}</Label>
                  <span className="text-xs text-muted-foreground ml-auto">{settings.fontSize}px</span>
                </div>
                <Slider
                  value={[settings.fontSize]}
                  onValueChange={([value]) => onSettingsChange({ ...settings, fontSize: value })}
                  min={14}
                  max={40}
                  step={1}
                  className="w-full"
                />
              </div>

              {/* Межстрочный интервал */}
              <div className="space-y-3">
                <div className="flex items-center gap-2">
                  <AlignJustify className="w-4 h-4 text-muted-foreground" />
                  <Label className="text-xs">{t.lineHeight}</Label>
                  <span className="text-xs text-muted-foreground ml-auto">{settings.lineHeight}</span>
                </div>
                <Slider
                  value={[settings.lineHeight * 10]}
                  onValueChange={([value]) => onSettingsChange({ ...settings, lineHeight: value / 10 })}
                  min={12}
                  max={25}
                  step={1}
                  className="w-full"
                />
              </div>

              {/* Интервал проверки */}
              <div className="space-y-3">
                <div className="flex items-center gap-2">
                  <Clock className="w-4 h-4 text-muted-foreground" />
                  <Label className="text-xs">{t.interval}</Label>
                  <span className="text-xs text-muted-foreground ml-auto">{intervalMinutes} {t.minutes}</span>
                </div>
                <Slider
                  value={[intervalMinutes]}
                  onValueChange={([value]) => onIntervalChange(value)}
                  min={1}
                  max={15}
                  step={1}
                  className="w-full"
                />
              </div>

              <div className="space-y-3">
                <div className="flex items-center gap-2">
                  <FileText className="w-4 h-4 text-muted-foreground" />
                  <Label className="text-xs">{t.wordsPerPage}</Label>
                  <span className="text-xs text-muted-foreground ml-auto">{settings.wordsPerPage}</span>
                </div>
                <Slider
                  value={[settings.wordsPerPage]}
                  onValueChange={([value]) => onSettingsChange({ ...settings, wordsPerPage: value })}
                  min={100}
                  max={1000}
                  step={50}
                  className="w-full"
                />
              </div>

              {/* Жирность текста */}
              <div className="space-y-3">
                <div className="flex items-center gap-2">
                  <Type className="w-4 h-4 text-muted-foreground font-bold" />
                  <Label className="text-xs">{t.fontWeight}</Label>
                  <span className="text-xs text-muted-foreground ml-auto">{settings.fontWeight}</span>
                </div>
                <Slider
                  value={[settings.fontWeight]}
                  onValueChange={([value]) => onSettingsChange({ ...settings, fontWeight: value })}
                  min={300}
                  max={900}
                  step={100}
                  className="w-full"
                />
              </div>

              {/* Шрифт */}
              <div className="space-y-3 sm:col-span-2">
                <div className="flex items-center gap-2">
                  <Type className="w-4 h-4 text-muted-foreground" />
                  <Label className="text-xs">{t.fontFamily}</Label>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  {[
                    { name: "Serif", value: "serif" },
                    { name: "Sans", value: "sans-serif" },
                    { name: "Georgia", value: "Georgia, serif" },
                    { name: "Mono", value: "monospace" },
                  ].map((font) => (
                    <button
                      key={font.value}
                      onClick={() => onSettingsChange({ ...settings, fontFamily: font.value })}
                      className={`
                            py-2 px-3 rounded-md text-xs transition-all border
                            ${settings.fontFamily === font.value
                          ? "bg-primary text-primary-foreground border-primary"
                          : "bg-muted/30 border-border/50 hover:bg-muted/50 text-foreground"
                        }
                        `}
                      style={{ fontFamily: font.value }}
                    >
                      {font.name}
                    </button>
                  ))}
                </div>
              </div>

              {/* Тема */}
              <div className="space-y-3 sm:col-span-2">
                <div className="flex items-center gap-2">
                  <Palette className="w-4 h-4 text-muted-foreground" />
                  <Label className="text-xs">{t.theme}</Label>
                </div>
                <div className="flex gap-2">
                  {(["dark", "light", "sepia", "night-plus"] as const).map((theme) => (
                    <button
                      key={theme}
                      onClick={() => {
                        onSettingsChange({ ...settings, theme })
                        document.documentElement.classList.remove("dark", "light", "sepia", "night-plus")
                        if (theme === "dark") {
                          document.documentElement.classList.add("dark")
                        } else if (theme === "sepia") {
                          document.documentElement.classList.add("sepia")
                        } else if (theme === "night-plus") {
                          document.documentElement.classList.add("night-plus")
                        }
                      }}
                      className={`
                            flex-1 py-2 px-3 rounded-md text-xs font-medium transition-all
                            ${settings.theme === theme
                          ? "ring-2 ring-primary ring-offset-2 ring-offset-background"
                          : "hover:opacity-80"
                        }
                        `}
                      style={{
                        backgroundColor: theme === "dark" ? "#1a1a2e" : theme === "sepia" ? "#f4ecd8" : theme === "night-plus" ? "#121212" : "#ffffff",
                        color: theme === "dark" ? "#e0e0e0" : theme === "sepia" ? "#5c4b37" : theme === "night-plus" ? "#D0D0D0" : "#1a1a1a",
                        border: `1px solid ${theme === "light" ? "#e0e0e0" : theme === "night-plus" ? "#333" : "transparent"}`,
                      }}
                    >
                      {theme === "dark" ? t.themeDark : theme === "sepia" ? t.themeSepia : theme === "night-plus" ? "Night+" : t.themeLight}
                    </button>
                  ))}
                </div>
                {settings.theme === "night-plus" && (
                  <div className="mt-2 p-3 rounded-lg bg-[#121212] border border-[#333]">
                    <p className="text-xs font-semibold text-[#D0D0D0] mb-1">ReRead Night+ (Eye Care)</p>
                    <p className="text-[10px] text-[#A0A0A0] leading-relaxed">
                      Бережный ночной режим, разработанный для длительного чтения в темноте.
                      Снижает нагрузку на глаза, убирает ослепляющий контраст и создаёт среду, близкую к бумажному чтению.
                    </p>
                  </div>
                )}
                {settings.theme === "night-plus" && settings.fontSize > 30 && (
                  <div className="mt-2 p-3 rounded-lg bg-[#1A1A1A] border border-blue-500/20">
                    <p className="text-xs font-semibold text-blue-400 mb-1">Night+ XL Active</p>
                    <p className="text-[10px] text-[#A0A0A0] leading-relaxed">
                      Активирован режим увеличенного текста. Интерфейс адаптирован для максимального комфорта глаз.
                    </p>
                  </div>
                )}
              </div>

              {/* Эффекты */}
              <div className="space-y-4 pt-4 border-t border-border">
                <div className="flex items-center gap-2">
                  <Zap className="w-4 h-4 text-muted-foreground" />
                  <Label className="text-xs font-medium">Визуальные эффекты</Label>
                </div>
                <div className="flex items-center justify-between p-3 rounded-lg bg-muted/20 border border-border/50">
                  <div className="space-y-0.5">
                    <Label className="text-[11px] font-bold">Анимация страниц</Label>
                    <p className="text-[10px] text-muted-foreground italic">3D-эффект перелистывания</p>
                  </div>
                  <Switch
                    checked={settings.pageTurnAnimation}
                    onCheckedChange={(val) => onSettingsChange({ ...settings, pageTurnAnimation: val })}
                  />
                </div>
              </div>

              {/* Горячие клавиши */}
              <div className="space-y-4 sm:col-span-2 pt-4 border-t border-border">
                <div className="flex items-center gap-2">
                  <Keyboard className="w-4 h-4 text-muted-foreground" />
                  <Label className="text-xs font-medium">{t.hotkeys}</Label>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {[
                    { id: "nextPage", label: "След. страница", value: settings.hotkeys?.nextPage || "ArrowRight" },
                    { id: "prevPage", label: "Пред. страница", value: settings.hotkeys?.prevPage || "ArrowLeft" },
                    { id: "search", label: "Поиск", value: settings.hotkeys?.search || "f" },
                    { id: "bookmark", label: "Закладка", value: settings.hotkeys?.bookmark || "b" },
                    { id: "settings", label: "Настройки", value: settings.hotkeys?.settings || "s" },
                    { id: "toc", label: "Оглавление", value: settings.hotkeys?.toc || "m" },
                    { id: "notes", label: "Заметки", value: settings.hotkeys?.notes || "n" },
                    { id: "pause", label: "Пауза/Плей", value: settings.hotkeys?.pause || "p" },
                  ].map((hk) => (
                    <HotkeyInput
                      key={hk.id}
                      label={hk.label}
                      value={hk.value}
                      onChange={(newKey) => {
                        onSettingsChange({
                          ...settings,
                          hotkeys: { ...settings.hotkeys, [hk.id]: newKey },
                        })
                      }}
                    />
                  ))}
                </div>
              </div>
            </div>

            {/* Дополнительные настройки */}
            <div className="pt-4 border-t border-border space-y-4">
              <div className="flex items-center justify-between">
                <div className="space-y-0.5">
                  <Label className="text-sm font-medium">{t.twoColumns}</Label>
                  <p className="text-[10px] text-muted-foreground">Оптимально для широких мониторов</p>
                </div>
                <button
                  onClick={() => onSettingsChange({ ...settings, twoColumns: !settings.twoColumns })}
                  className={`
                        relative inline-flex h-6 w-11 shrink-0 cursor-pointer items-center rounded-full transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background
                        ${settings.twoColumns ? "bg-primary" : "bg-muted"}
                    `}
                >
                  <span
                    className={`
                        pointer-events-none block h-4 w-4 rounded-full bg-background shadow-lg ring-0 transition-transform
                        ${settings.twoColumns ? "translate-x-6" : "translate-x-1"}
                        `}
                  />
                </button>
              </div>

              <div className="flex items-center justify-between">
                <div className="space-y-0.5">
                  <Label className="text-sm font-medium">{t.scrollMode}</Label>
                  <p className="text-[10px] text-muted-foreground">FBReader style: скролл вместо перелистывания</p>
                </div>
                <button
                  onClick={() => onSettingsChange({ ...settings, scrollMode: !settings.scrollMode })}
                  className={`
                        relative inline-flex h-6 w-11 shrink-0 cursor-pointer items-center rounded-full transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background
                        ${settings.scrollMode ? "bg-primary" : "bg-muted"}
                    `}
                >
                  <span
                    className={`
                        pointer-events-none block h-4 w-4 rounded-full bg-background shadow-lg ring-0 transition-transform
                        ${settings.scrollMode ? "translate-x-6" : "translate-x-1"}
                        `}
                  />
                </button>
              </div>
            </div>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  )
}
