"use client"

import { useState, useEffect } from "react"
import { Language, translations } from "@/lib/translations"
import { Button } from "@/components/ui/button"
import { Label } from "@/components/ui/label"
import { Input } from "@/components/ui/input"
import { Switch } from "@/components/ui/switch"
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
    DialogTrigger,
} from "@/components/ui/dialog"
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from "@/components/ui/select"
import * as DialogPrimitive from "@radix-ui/react-dialog"
import { Settings, Save, Bot, Key, X } from "lucide-react"

export function SettingsDialog() {
    const [isOpen, setIsOpen] = useState(false)

    // Settings State
    const [modelProvider, setModelProvider] = useState("gemini")
    const [apiKey, setApiKey] = useState("")
    const [modelName, setModelName] = useState("")
    const [autoSummarize, setAutoSummarize] = useState(false)
    const [summaryLength, setSummaryLength] = useState("medium")
    const [promptStyle, setPromptStyle] = useState("standard")
    const [summaryTone, setSummaryTone] = useState("educational")
    const [minWordsForSummary, setMinWordsForSummary] = useState(500)
    const [language, setLanguage] = useState<Language>("ru")

    const t = translations[language].settings

    // Load settings on mount
    useEffect(() => {
        const savedSettings = localStorage.getItem("reader_settings")
        if (savedSettings) {
            try {
                const parsed = JSON.parse(savedSettings)
                setModelProvider(parsed.modelProvider || "gemini")
                setApiKey(parsed.apiKey || "")
                setModelName(parsed.modelName || "")
                setAutoSummarize(parsed.autoSummarize || false)
                setSummaryLength(parsed.summaryLength || "medium")
                setPromptStyle(parsed.promptStyle || "standard")
                setSummaryTone(parsed.summaryTone || "educational")
                setMinWordsForSummary(parsed.minWordsForSummary || 500)
                if (parsed.language) setLanguage(parsed.language)
            } catch (e) {
                console.error("Failed to parse settings", e)
            }
        }
    }, [])

    const handleSave = () => {
        const existingSettings = JSON.parse(localStorage.getItem("reader_settings") || "{}")
        const newSettings = {
            ...existingSettings,
            modelProvider,
            apiKey,
            modelName,
            autoSummarize,
            summaryLength,
            promptStyle,
            summaryTone,
            minWordsForSummary
        }
        localStorage.setItem("reader_settings", JSON.stringify(newSettings))
        setIsOpen(false)
        // Refresh page to apply settings if in reader
        if (window.location.pathname.includes("/read")) {
            window.location.reload()
        }
    }

    return (
        <Dialog open={isOpen} onOpenChange={setIsOpen}>
            <DialogTrigger asChild>
                <Button variant="ghost" size="sm" className="w-full justify-start text-muted-foreground hover:text-white">
                    <Settings className="w-4 h-4 mr-2" />
                    {t.title}
                </Button>
            </DialogTrigger>
            <DialogContent className="sm:max-w-125 bg-[#1e1e1e] border-[#333] text-gray-200">
                <DialogHeader>
                    <div className="flex items-center justify-between">
                        <DialogTitle>{t.aiSettings}</DialogTitle>
                        <DialogPrimitive.Close className="h-8 w-8 text-white/40 hover:text-white flex items-center justify-center rounded-full transition-colors">
                            <X className="w-4 h-4" />
                        </DialogPrimitive.Close>
                    </div>
                    <DialogDescription className="text-gray-400">
                        {t.aiDesc}
                    </DialogDescription>
                </DialogHeader>

                <div className="grid gap-6 py-4 overflow-y-auto max-h-[70vh] pr-2 scrollbar-thin scrollbar-thumb-[#333]">
                    {/* AI Provider Section */}
                    <div className="space-y-4">
                        <h3 className="text-sm font-medium text-white flex items-center gap-2">
                            <Bot className="w-4 h-4 text-blue-400" />
                            AI Ассистент (Пересказ)
                        </h3>

                        <div className="grid grid-cols-4 items-center gap-4">
                            <Label htmlFor="provider" className="text-right text-gray-400">Модель</Label>
                            <Select value={modelProvider} onValueChange={setModelProvider}>
                                <SelectTrigger className="col-span-3 bg-[#252526] border-[#444] text-gray-200">
                                    <SelectValue placeholder="Select model" />
                                </SelectTrigger>
                                <SelectContent className="bg-[#252526] border-[#444] text-gray-200">
                                    <SelectItem value="gemini">Google Gemini (Бесплатно через AI Studio)</SelectItem>
                                    <SelectItem value="openrouter">OpenRouter (Есть бесплатные модели)</SelectItem>
                                    <SelectItem value="gpt4o">OpenAI GPT-4o</SelectItem>
                                    <SelectItem value="local">Local WebLLM (Нагружает устройство)</SelectItem>
                                </SelectContent>
                            </Select>
                        </div>

                        {modelProvider !== "local" && (
                            <div className="space-y-4">
                                <div className="grid grid-cols-4 items-center gap-4">
                                    <Label htmlFor="apikey" className="text-right text-gray-400">API Key</Label>
                                    <div className="col-span-3 relative">
                                        <Input
                                            id="apikey"
                                            type="password"
                                            value={apiKey}
                                            onChange={(e) => setApiKey(e.target.value)}
                                            placeholder={
                                                modelProvider === "gemini" ? "AIzaSy..." :
                                                    modelProvider === "openrouter" ? "sk-or-v1-..." : "sk-..."
                                            }
                                            className="bg-[#252526] border-[#444] text-gray-200 pr-8"
                                        />
                                        <Key className="absolute right-2.5 top-2.5 w-4 h-4 text-gray-500" />
                                    </div>
                                </div>

                                {modelProvider === "openrouter" && (
                                    <div className="grid grid-cols-4 items-center gap-4">
                                        <Label htmlFor="modelname" className="text-right text-gray-400 text-xs">Модель</Label>
                                        <Input
                                            id="modelname"
                                            value={modelName}
                                            onChange={(e) => setModelName(e.target.value)}
                                            placeholder="meta-llama/llama-3-8b-instruct:free"
                                            className="col-span-3 bg-[#252526] border-[#444] text-gray-200"
                                        />
                                    </div>
                                )}
                            </div>
                        )}
                        <div className="text-xs text-gray-500 ml-[25%] pl-4 space-y-2 mt-2">
                            {modelProvider === "gemini" && (
                                <p className="text-blue-400/80 italic">
                                    Совет: Получите бесплатный ключ в Google AI Studio. Gemini 1.5 Flash работает очень быстро и бесплатно для личного пользования.
                                </p>
                            )}
                            {modelProvider === "openrouter" && (
                                <p className="text-green-400/80 italic">
                                    Совет: У OpenRouter есть модели с суффиксом <b>:free</b> (например, Llama 3 8B). Они работают бесплатно и не нагружают ваш ПК.
                                </p>
                            )}
                            {modelProvider === "local" && <p>Требуется мощный GPU. Работает прямо в браузере.</p>}
                        </div>
                    </div>

                    <div className="border-t border-[#333] my-2" />

                    {/* Summarization Settings */}
                    <div className="space-y-4">
                        <h3 className="text-sm font-medium text-white flex items-center gap-2">
                            <Settings className="w-4 h-4 text-green-400" />
                            Конфигурация пересказа
                        </h3>

                        <div className="flex items-center justify-between">
                            <Label htmlFor="auto-summary" className="text-gray-300">Авто-пересказ глав</Label>
                            <Switch
                                id="auto-summary"
                                checked={autoSummarize}
                                onCheckedChange={setAutoSummarize}
                            />
                        </div>

                        <div className="grid grid-cols-4 items-center gap-4">
                            <Label className="text-right text-gray-400">Детальность</Label>
                            <Select value={summaryLength} onValueChange={setSummaryLength}>
                                <SelectTrigger className="col-span-3 bg-[#252526] border-[#444] text-gray-200">
                                    <SelectValue />
                                </SelectTrigger>
                                <SelectContent className="bg-[#252526] border-[#444] text-gray-200">
                                    <SelectItem value="short">Кратко (Tezos)</SelectItem>
                                    <SelectItem value="medium">Стандартно</SelectItem>
                                    <SelectItem value="detailed">Подробно (с цитатами)</SelectItem>
                                </SelectContent>
                            </Select>
                        </div>

                        <div className="grid grid-cols-4 items-center gap-4">
                            <Label className="text-right text-gray-400 text-xs">Тон</Label>
                            <Select value={summaryTone} onValueChange={setSummaryTone}>
                                <SelectTrigger className="col-span-3 bg-[#252526] border-[#444] text-gray-200">
                                    <SelectValue />
                                </SelectTrigger>
                                <SelectContent className="bg-[#252526] border-[#444] text-gray-200">
                                    <SelectItem value="educational">Обучающий (пояснения)</SelectItem>
                                    <SelectItem value="brief">Краткие факты</SelectItem>
                                    <SelectItem value="story">Художественный пересказ</SelectItem>
                                </SelectContent>
                            </Select>
                        </div>

                        <div className="grid grid-cols-4 items-center gap-4">
                            <Label className="text-right text-gray-400 text-xs">Мин. слов</Label>
                            <Input
                                type="number"
                                value={minWordsForSummary}
                                onChange={(e) => setMinWordsForSummary(Number(e.target.value))}
                                className="col-span-3 bg-[#252526] border-[#444] text-gray-200"
                            />
                        </div>
                    </div>
                </div>

                <DialogFooter>
                    <Button type="submit" onClick={handleSave} className="bg-blue-600 hover:bg-blue-700 text-white">
                        <Save className="w-4 h-4 mr-2" />
                        Сохранить
                    </Button>
                </DialogFooter>
            </DialogContent>
        </Dialog>
    )
}
