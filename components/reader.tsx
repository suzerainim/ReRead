"use client"

import { useState, useCallback, useEffect } from "react"
import { useSearchParams, useRouter } from "next/navigation"
import { Language, translations } from "@/lib/translations"
import { ReadingView } from "./reading-view"
import { CheckModal } from "./check-modal"
import { SettingsPanel } from "./settings-panel"
import { TableOfContents } from "./table-of-contents"
import { Book, Settings, Sun, Moon, Library } from "lucide-react"
import { Button } from "@/components/ui/button"
import { SupportModal } from "./support-modal"
import { createClient } from "@/lib/supabase/client"
import Link from "next/link"
import { useOnlineStatus } from "@/hooks/use-online-status"

export interface Chapter {
  title: string
  content: string
  startIndex: number
  endIndex: number
}

export interface ReadingState {
  text: string
  chapters: Chapter[]
  currentChapterIndex: number
  currentPage: number
  isReading: boolean
  intervalMinutes: number
  bookTitle?: string
  bookAuthor?: string
  bookCover?: string
  readContent: string[]
  bookId?: string
  sessionSeconds: number
  totalSeconds: number
}

export interface ReaderSettings {
  fontSize: number
  lineHeight: number
  theme: "dark" | "light" | "sepia" | "night-plus"
  wordsPerPage: number
  fontFamily: string
  twoColumns: boolean
  fontWeight: number
  language: Language
  hotkeys: {
    nextPage: string
    prevPage: string
    search: string
    bookmark: string
    settings: string
    toc: string
    notes: string
    pause: string
  }
  modelProvider: string
  apiKey: string
  modelName: string
  autoSummarize: boolean
  summaryLength: string
  summaryTone: string
  promptStyle: string
  minWordsForSummary: number
  scrollMode: boolean
  dailyGoalMinutes: number
  showPerformance: boolean
  pageTurnAnimation: boolean
}

export function Reader({ initialBook }: { initialBook?: any }) {
  const searchParams = useSearchParams()
  const router = useRouter()
  const bookId = searchParams.get("book")
  const supabase = createClient()

  const [state, setState] = useState<ReadingState>({
    text: "",
    chapters: [],
    currentChapterIndex: 0,
    currentPage: 0,
    isReading: false,
    intervalMinutes: 5,
    readContent: [],
    sessionSeconds: 0,
    totalSeconds: 0,
    bookId: bookId || undefined
  })

  const [settings, setSettings] = useState<ReaderSettings>({
    fontSize: 18,
    lineHeight: 1.8,
    theme: "dark",
    wordsPerPage: 250,
    fontFamily: "serif",
    twoColumns: true,
    fontWeight: 400,
    language: "ru",
    showPerformance: false,
    hotkeys: {
      nextPage: "ArrowRight",
      prevPage: "ArrowLeft",
      search: "f",
      bookmark: "b",
      settings: "s",
      toc: "m",
      notes: "n",
      pause: "p",
    },
    modelProvider: "openai",
    apiKey: "",
    modelName: "gpt-4o",
    autoSummarize: false,
    summaryLength: "medium",
    summaryTone: "neutral",
    promptStyle: "concise",
    minWordsForSummary: 500,
    scrollMode: false,
    dailyGoalMinutes: 30,
    pageTurnAnimation: true,
  })

  const [showSettings, setShowSettings] = useState(false)
  const [showToc, setShowToc] = useState(false)
  const [showCheck, setShowCheck] = useState(false)
  const [currentCheckContent, setCurrentCheckContent] = useState("")
  const [showSupport, setShowSupport] = useState(false)
  const [trialDaysLeft, setTrialDaysLeft] = useState(30)
  const [isAuthenticated, setIsAuthenticated] = useState(false)
  const [mounted, setMounted] = useState(false)

  const isOnline = useOnlineStatus()
  const t = translations[settings.language]

  useEffect(() => {
    setMounted(true)
    const checkAuth = async () => {
      const { data: { session } } = await supabase.auth.getSession()
      setIsAuthenticated(!!session)
    }
    checkAuth()

    // Prefetch library for fast exit
    router.prefetch("/library")
  }, [supabase, router])

  // Load settings from localStorage
  useEffect(() => {
    const saved = localStorage.getItem("reader_settings")
    if (saved) {
      try {
        setSettings(prev => ({ ...prev, ...JSON.parse(saved) }))
      } catch (e) {
        console.error("Failed to parse settings", e)
      }
    }
  }, [])

  // Save settings to localStorage
  useEffect(() => {
    localStorage.setItem("reader_settings", JSON.stringify(settings))
  }, [settings])

  // Stats tracking and Heartbeat
  useEffect(() => {
    if (!state.isReading || showCheck) return

    const startTime = Date.now()
    const timer = setInterval(() => {
      setState(prev => ({
        ...prev,
        sessionSeconds: prev.sessionSeconds + 1,
        totalSeconds: prev.totalSeconds + 1
      }))
    }, 1000)

    // Save session on unmount or pause
    return () => {
      clearInterval(timer)
      const duration = Math.floor((Date.now() - startTime) / 1000)
      if (duration > 10 && bookId) { // Only log sessions longer than 10 seconds
        const session = {
          bookId,
          timestamp: new Date().toISOString(),
          duration,
          bookTitle: state.bookTitle
        }
        const savedSessions = JSON.parse(localStorage.getItem("reading_history") || "[]")
        savedSessions.push(session)
        // Keep last 1000 sessions
        localStorage.setItem("reading_history", JSON.stringify(savedSessions.slice(-1000)))
      }
    }
  }, [state.isReading, showCheck, bookId, state.bookTitle])

  // Load/Save total time per book
  useEffect(() => {
    if (!bookId) return
    const saved = localStorage.getItem(`stats_${bookId}`)
    if (saved) {
      try {
        const { totalSeconds } = JSON.parse(saved)
        setState(prev => ({ ...prev, totalSeconds: totalSeconds || 0 }))
      } catch (e) { console.error(e) }
    }
  }, [bookId])

  useEffect(() => {
    if (!bookId || state.totalSeconds === 0) return
    localStorage.setItem(`stats_${bookId}`, JSON.stringify({ totalSeconds: state.totalSeconds }))
  }, [bookId, state.totalSeconds])

  // Save progress to Supabase
  useEffect(() => {
    if (!bookId || !state.isReading) return

    const timer = setTimeout(async () => {
      try {
        await supabase
          .from("books")
          .update({
            last_chapter: state.currentChapterIndex,
            last_page: state.currentPage,
            updated_at: new Date().toISOString()
          })
          .eq("id", bookId)
      } catch (err) {
        console.error("Failed to save progress:", err)
      }
    }, 2000)

    return () => clearTimeout(timer)
  }, [bookId, state.currentChapterIndex, state.currentPage, state.isReading, supabase])

  useEffect(() => {
    const loadBook = async () => {
      if (!bookId) return

      // Use initialBook if it matches the requested ID to avoid extra fetch
      if (initialBook && initialBook.id === bookId) {
        setState((prev) => ({
          ...prev,
          text: initialBook.content,
          chapters: parseChapters(initialBook.content),
          currentChapterIndex: initialBook.last_chapter || 0,
          currentPage: initialBook.last_page || 0,
          bookTitle: initialBook.title,
          bookAuthor: initialBook.author,
          bookCover: initialBook.cover_url,
          isReading: true,
          bookId: initialBook.id
        }))
        return
      }

      try {
        const { data, error } = await supabase.from("books").select("*").eq("id", bookId).maybeSingle()
        if (error) throw error
        if (data) {
          setState((prev) => ({
            ...prev,
            text: data.content,
            chapters: parseChapters(data.content),
            currentChapterIndex: data.last_chapter || 0,
            currentPage: data.last_page || 0,
            bookTitle: data.title,
            bookAuthor: data.author,
            bookCover: data.cover_url,
            isReading: true,
            bookId: data.id
          }))
        }
      } catch (err) {
        console.error("Failed to load book:", err)
      }
    }

    loadBook()
  }, [bookId, supabase, initialBook])

  const handleTimerTrigger = useCallback((currentPageFallback?: string) => {
    let contentToAnalyze = state.readContent.join("\n\n")

    // If we haven't read much (e.g. stayed on one page), use current page as fallback
    if (contentToAnalyze.length < 200 && currentPageFallback) {
      contentToAnalyze = currentPageFallback
    }

    if (contentToAnalyze.length > 200) {
      setCurrentCheckContent(contentToAnalyze)
      setShowCheck(true)
      setState(prev => ({ ...prev, readContent: [] }))
    }
  }, [state.readContent])

  const handlePageRead = useCallback((content: string) => {
    setState(prev => ({ ...prev, readContent: [...prev.readContent, content] }))
  }, [])

  const handleCheckComplete = useCallback(() => {
    setShowCheck(false)
    setCurrentCheckContent("")
  }, [])

  const handleIntervalChange = useCallback((value: number) => {
    setState(prev => ({ ...prev, intervalMinutes: value }))
  }, [])

  const toggleTheme = useCallback(() => {
    setSettings(prev => ({
      ...prev,
      theme: prev.theme === "dark" ? "light" : prev.theme === "light" ? "sepia" : prev.theme === "sepia" ? "night-plus" : "dark"
    }))
  }, [])

  return (
    <div
      suppressHydrationWarning
      className={`min-h-screen flex flex-col transition-colors duration-500 ${!mounted ? "bg-[#0a0a0b] text-zinc-100" /* Default SSR theme */
        : settings.theme === "dark" ? "bg-[#0a0a0b] text-zinc-100"
          : settings.theme === "sepia" ? "bg-[#f4ecd8] text-[#5c4b37]"
            : settings.theme === "night-plus" ? "bg-[#050505] text-[#888888]"
              : "bg-white text-zinc-900"
        }`}>
      {/* Header */}
      {!state.isReading && (
        <header className="h-16 border-b border-white/5 flex items-center justify-between px-6 bg-black/20 backdrop-blur-xl sticky top-0 z-50">
          <div className="flex items-center gap-4">
            <Link href="/" className="flex items-center gap-2 group">
              <div className="w-8 h-8 rounded-lg bg-blue-600 flex items-center justify-center shadow-lg group-hover:scale-110 transition-transform">
                <Book className="w-5 h-5 text-white" />
              </div>
              <span className="font-bold text-lg tracking-tight">ReRead</span>
            </Link>
          </div>

          <div className="flex items-center gap-2" suppressHydrationWarning>
            {mounted && (
              <>
                {!isOnline && (
                  <div className="flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-500/10 text-amber-500 text-xs font-medium border border-amber-500/20">
                    <div className="w-1.5 h-1.5 rounded-full bg-amber-500 animate-pulse" />
                    Offline
                  </div>
                )}
                {isAuthenticated && (
                  <Button asChild variant="ghost" size="icon" className="h-9 w-9">
                    <Link href="/library">
                      <Library className="w-4 h-4" />
                    </Link>
                  </Button>
                )}
              </>
            )}
            <Button variant="ghost" size="icon" className="h-9 w-9" onClick={toggleTheme}>
              {mounted && settings.theme === "dark" ? <Moon className="w-4 h-4" /> : <Sun className="w-4 h-4" />}
            </Button>
            <Button variant="ghost" size="icon" className="h-9 w-9" onClick={() => setShowSettings(!showSettings)}>
              <Settings className="w-4 h-4" />
            </Button>
          </div>
        </header>
      )}

      <SettingsPanel
        intervalMinutes={state.intervalMinutes}
        onIntervalChange={handleIntervalChange}
        settings={settings}
        onSettingsChange={setSettings}
        onClose={() => setShowSettings(false)}
        trialDaysLeft={trialDaysLeft}
        sessionSeconds={state.sessionSeconds}
        totalSeconds={state.totalSeconds}
        isOpen={showSettings}
      />

      <div className="flex-1 overflow-hidden">
        {state.isReading && (
          <ReadingView
            chapters={state.chapters}
            currentChapterIndex={state.currentChapterIndex}
            currentPage={state.currentPage}
            intervalMinutes={state.intervalMinutes}
            settings={settings}
            bookTitle={state.bookTitle}
            bookAuthor={state.bookAuthor}
            bookCover={state.bookCover}
            onTimerTrigger={handleTimerTrigger}
            onChapterChange={(index) => setState((prev) => ({ ...prev, currentChapterIndex: index, currentPage: 0 }))}
            onPageChange={(page, pageContent) => {
              setState((prev) => ({ ...prev, currentPage: page }))
              if (pageContent) handlePageRead(pageContent)
            }}
            onToggleSettings={() => setShowSettings(!showSettings)}
            onToggleToc={() => setShowToc(!showToc)}
            onClose={() => router.push("/library")}
            onShowSupport={() => setShowSupport(true)}
            trialDaysLeft={trialDaysLeft}
            sessionSeconds={state.sessionSeconds}
            totalSeconds={state.totalSeconds}
            bookId={state.bookId}
          />
        )}
      </div>

      {showCheck && (
        <CheckModal
          content={currentCheckContent}
          onComplete={handleCheckComplete}
          onClose={() => setShowCheck(false)}
          trialDaysLeft={trialDaysLeft}
        />
      )}

      <SupportModal
        isOpen={showSupport}
        onClose={() => setShowSupport(false)}
        trialDaysLeft={trialDaysLeft}
      />
    </div>
  )
}

function parseChapters(text: string): Chapter[] {
  if (!text) return []

  // High-performance regex-based parsing
  const chapterPattern = /^(?:Глава|Chapter|ГЛАВА|CHAPTER)\s*\d+.*$/igm
  const chapters: Chapter[] = []
  const matches: { title: string, index: number }[] = []

  let match: RegExpExecArray | null
  while ((match = chapterPattern.exec(text)) !== null) {
    matches.push({ title: match[0].trim(), index: match.index })
  }

  if (matches.length === 0) {
    // Fallback: logical split
    const words = text.split(/\s+/)
    const wordsPerChapter = 2000
    for (let i = 0; i < words.length; i += wordsPerChapter) {
      const chapterWords = words.slice(i, i + wordsPerChapter)
      chapters.push({
        title: `Часть ${Math.floor(i / wordsPerChapter) + 1}`,
        content: chapterWords.join(" "),
        startIndex: i,
        endIndex: i + chapterWords.length,
      })
    }
    return chapters
  }

  // Handle text before first chapter
  if (matches[0].index > 0) {
    const content = text.slice(0, matches[0].index).trim()
    if (content) {
      chapters.push({
        title: "Начало",
        content,
        startIndex: 0,
        endIndex: matches[0].index
      })
    }
  }

  for (let i = 0; i < matches.length; i++) {
    const start = matches[i].index
    const end = i < matches.length - 1 ? matches[i + 1].index : text.length
    const fullContent = text.slice(start, end).trim()

    // Title is the first line of the matched block
    const firstNewLine = fullContent.indexOf('\n')
    const title = firstNewLine !== -1 ? fullContent.substring(0, firstNewLine).trim() : matches[i].title
    const content = firstNewLine !== -1 ? fullContent.substring(firstNewLine).trim() : ""

    chapters.push({
      title,
      content: content || " ",
      startIndex: start,
      endIndex: end
    })
  }

  return chapters
}
