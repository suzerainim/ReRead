"use client"

import { useState, useEffect } from "react"
import { Button } from "@/components/ui/button"
import { Textarea } from "@/components/ui/textarea"
import { CheckCircle, XCircle, Loader2, BookOpen, X, WifiOff, Sparkles } from "lucide-react"
import { Language, translations } from "@/lib/translations"
import { useOnlineStatus } from "@/hooks/use-online-status"

interface CheckModalProps {
  content: string
  onComplete: () => void
  onClose: () => void
  trialDaysLeft: number
}

interface AIFeedback {
  isCorrect: boolean
  feedback: string
  keyPoints: string[]
}

export function CheckModal({ content, onComplete, onClose, trialDaysLeft }: CheckModalProps) {
  const [userAnswer, setUserAnswer] = useState("")
  const [isLoading, setIsLoading] = useState(false)
  const [feedback, setFeedback] = useState<AIFeedback | null>(null)
  const [question, setQuestion] = useState<string | null>(null)
  const [isGeneratingQuestion, setIsGeneratingQuestion] = useState(true)
  const [aiSettings, setAiSettings] = useState<any>(null)
  const isOnline = useOnlineStatus()

  const currentLang = (aiSettings?.language as Language) || "ru"
  const t = translations[currentLang].ai

  const isLocked = trialDaysLeft <= -2

  useEffect(() => {
    const saved = localStorage.getItem("reader_settings")
    if (saved) {
      try {
        setAiSettings(JSON.parse(saved))
      } catch (e) {
        console.error("Settings error", e)
      }
    }
    if (!isLocked) {
      if (isOnline) {
        generateQuestion()
      } else {
        setIsGeneratingQuestion(false)
        setQuestion("AI-проверка недоступна в офлайн режиме. Вы можете продолжить чтение.")
      }
    }
  }, [isLocked, isOnline])

  async function generateQuestion() {
    setIsGeneratingQuestion(true)
    try {
      const response = await fetch("/api/generate-question", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          content: content.slice(0, 3000),
          aiSettings: JSON.parse(localStorage.getItem("reader_settings") || "{}")
        }),
      })
      const data = await response.json()
      setQuestion(data.question)
    } catch {
      setQuestion("Перескажите основные события и идеи из прочитанного фрагмента.")
    } finally {
      setIsGeneratingQuestion(false)
    }
  }

  async function handleSubmit() {
    if (!userAnswer.trim()) return

    setIsLoading(true)
    try {
      const response = await fetch("/api/check-answer", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          content: content.slice(0, 3000),
          question,
          userAnswer,
          aiSettings: JSON.parse(localStorage.getItem("reader_settings") || "{}")
        }),
      })
      const data = await response.json()
      setFeedback(data)
    } catch {
      setFeedback({
        isCorrect: true,
        feedback: "Не удалось проверить ответ, но вы молодец что делаете пересказ!",
        keyPoints: [],
      })
    } finally {
      setIsLoading(false)
    }
  }

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-in fade-in duration-300">
      <div className="w-full max-w-lg bg-[#1c1c1e] border border-white/10 rounded-3xl shadow-3xl overflow-hidden scale-100 animate-in zoom-in-95 duration-300">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-5 border-b border-white/5 bg-white/[0.02]">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-blue-500/10 flex items-center justify-center ring-1 ring-blue-500/20">
              <BookOpen className="w-5 h-5 text-blue-400" />
            </div>
            <div>
              <h3 className="text-base font-bold text-white leading-tight">{t.checkTitle}</h3>
              <p className="text-[10px] text-white/40 uppercase tracking-widest font-bold">{t.checkSubtitle}</p>
            </div>
          </div>
          <Button variant="ghost" size="icon" className="h-8 w-8 text-white/20 hover:text-white" onClick={onClose}>
            <X className="w-4 h-4" />
          </Button>
        </div>

        {/* Content */}
        <div className="p-6 space-y-6">
          {/* Question Box */}
          <div className="relative p-6 rounded-2xl bg-blue-500/5 border border-blue-500/10 overflow-hidden group">
            <div className="absolute top-0 left-0 w-1 h-full bg-blue-500/40" />
            {isLocked ? (
              <div className="py-4 text-center space-y-4">
                <div className="w-12 h-12 bg-amber-500/10 rounded-full flex items-center justify-center mx-auto ring-1 ring-amber-500/20">
                  <CheckCircle className="w-6 h-6 text-amber-500" />
                </div>
                <p className="text-xs text-white/60 leading-relaxed px-4">
                  Проверка понимания через AI доступна только в Премиум версии.
                  Ваш пробный период завершен.
                </p>
                <Button variant="outline" size="sm" onClick={onClose} className="rounded-xl border-white/10 hover:bg-white/5">
                  Продолжить читать (Free)
                </Button>
              </div>
            ) : isGeneratingQuestion ? (
              <div className="flex flex-col items-center justify-center py-6 gap-3">
                <Loader2 className="w-6 h-6 text-blue-400 animate-spin" />
                <span className="text-xs font-bold text-blue-400/60 uppercase tracking-widest animate-pulse">{t.generatingQuestion}</span>
              </div>
            ) : !isOnline ? (
              <div className="flex flex-col items-center gap-4 py-6 text-white/40">
                <WifiOff className="w-10 h-10 opacity-20" />
                <p className="text-sm font-medium text-white/80 leading-relaxed text-center italic">«{question}»</p>
              </div>
            ) : (
              <div className="space-y-4">
                <div className="flex items-center gap-2">
                  <Sparkles className="w-3 h-3 text-blue-400" />
                  <span className="text-[9px] font-bold text-blue-400 uppercase tracking-widest">AI Анализ текста</span>
                </div>
                <p className="text-[15px] font-medium text-white/90 leading-relaxed font-serif tracking-wide italic">«{question}»</p>
              </div>
            )}
          </div>

          {/* Answer Input */}
          {!feedback && isOnline && !isLocked && (
            <div className="space-y-4">
              <Textarea
                value={userAnswer}
                onChange={(e) => setUserAnswer(e.target.value)}
                placeholder="Ваш развернутый ответ на вопрос..."
                className="min-h-[140px] resize-none bg-white/[0.03] border-white/5 rounded-2xl p-4 text-sm focus-visible:ring-blue-500/30 transition-all placeholder:text-white/10"
                disabled={isLoading || isGeneratingQuestion}
              />
              <div className="flex items-center justify-between gap-4">
                <Button variant="ghost" size="sm" onClick={onClose} className="text-white/30 hover:text-white hover:bg-white/5 rounded-xl">
                  Пропустить
                </Button>
                <Button
                  size="lg"
                  onClick={handleSubmit}
                  disabled={isLoading || !userAnswer.trim() || isGeneratingQuestion}
                  className="bg-blue-600 hover:bg-blue-500 text-white font-bold rounded-xl px-8 shadow-lg shadow-blue-500/20 transition-all"
                >
                  {isLoading ? (
                    <>
                      <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                      Проверяем...
                    </>
                  ) : (
                    "Проверить ответ"
                  )}
                </Button>
              </div>
            </div>
          )}

          {!feedback && !isOnline && (
            <div className="flex justify-center">
              <Button onClick={onClose} className="w-full" size="sm">
                Продолжить чтение
              </Button>
            </div>
          )}

          {/* Feedback */}
          {feedback && (
            <div className="space-y-4">
              <div
                className={`flex items-start gap-3 p-4 rounded-xl ${feedback.isCorrect
                  ? "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400"
                  : "bg-amber-500/10 text-amber-600 dark:text-amber-400"
                  }`}
              >
                {feedback.isCorrect ? (
                  <CheckCircle className="w-5 h-5 mt-0.5 shrink-0" />
                ) : (
                  <XCircle className="w-5 h-5 mt-0.5 shrink-0" />
                )}
                <div>
                  <p className="text-sm font-medium">{feedback.isCorrect ? "Отлично!" : "Можно лучше"}</p>
                  <p className="text-xs mt-1 opacity-90 leading-relaxed">{feedback.feedback}</p>
                </div>
              </div>

              {feedback.keyPoints.length > 0 && (
                <div className="space-y-2">
                  <p className="text-xs font-medium text-muted-foreground">Ключевые моменты:</p>
                  <ul className="text-xs space-y-1.5 text-foreground/80">
                    {feedback.keyPoints.map((point, i) => (
                      <li key={i} className="flex items-start gap-2">
                        <span className="text-primary mt-0.5">•</span>
                        <span>{point}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              <Button onClick={onComplete} className="w-full" size="sm">
                {t.continueBtn}
              </Button>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
