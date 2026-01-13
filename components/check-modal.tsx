"use client"

import { useState, useEffect } from "react"
import { Button } from "@/components/ui/button"
import { Textarea } from "@/components/ui/textarea"
import { CheckCircle, XCircle, Loader2, BookOpen, X, WifiOff } from "lucide-react"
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
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-background/90 backdrop-blur-md">
      <div className="w-full max-w-md mx-4 bg-card border border-border rounded-2xl shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-border">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-primary/10 flex items-center justify-center">
              <BookOpen className="w-4 h-4 text-primary" />
            </div>
            <div>
              <h3 className="text-sm font-medium text-foreground">{t.checkTitle}</h3>
              <p className="text-xs text-muted-foreground">{t.checkSubtitle}</p>
            </div>
          </div>
          <Button variant="ghost" size="icon" className="h-8 w-8" onClick={onClose}>
            <X className="w-4 h-4" />
          </Button>
        </div>

        {/* Content */}
        <div className="p-5 space-y-4">
          {/* Question */}
          <div className="p-4 rounded-xl bg-muted/50">
            {isLocked ? (
              <div className="py-2 text-center space-y-3">
                <div className="w-10 h-10 bg-amber-500/10 rounded-full flex items-center justify-center mx-auto">
                  <CheckCircle className="w-5 h-5 text-amber-500" />
                </div>
                <p className="text-xs text-muted-foreground leading-relaxed">
                  Проверка понимания через AI доступна только в Премиум версии.
                  Ваш 7-дневный пробный период завершен.
                </p>
                <Button variant="outline" size="sm" onClick={onClose} className="text-[10px] h-7">
                  Продолжить читать (Free)
                </Button>
              </div>
            ) : isGeneratingQuestion ? (
              <div className="flex items-center gap-2 text-muted-foreground">
                <Loader2 className="w-4 h-4 animate-spin" />
                <span className="text-sm">{t.generatingQuestion}</span>
              </div>
            ) : !isOnline ? (
              <div className="flex flex-col items-center gap-2 text-muted-foreground py-4">
                <WifiOff className="w-8 h-8 opacity-50" />
                <p className="text-sm font-medium text-foreground leading-relaxed text-center">{question}</p>
              </div>
            ) : (
              <p className="text-sm font-medium text-foreground leading-relaxed">{question}</p>
            )}
          </div>

          {/* Answer Input */}
          {!feedback && isOnline && (
            <>
              <Textarea
                value={userAnswer}
                onChange={(e) => setUserAnswer(e.target.value)}
                placeholder="Напишите ваш пересказ..."
                className="min-h-25 resize-none bg-muted/30 border-border/50 text-sm"
                disabled={isLoading}
              />
              <div className="flex justify-end gap-2">
                <Button variant="ghost" size="sm" onClick={onClose} className="text-xs">
                  Пропустить
                </Button>
                <Button size="sm" onClick={handleSubmit} disabled={isLoading || !userAnswer.trim()} className="text-xs">
                  {isLoading ? (
                    <>
                      <Loader2 className="w-3.5 h-3.5 mr-1.5 animate-spin" />
                      {t.checkingBtn}
                    </>
                  ) : (
                    t.checkBtn
                  )}
                </Button>
              </div>
            </>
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
