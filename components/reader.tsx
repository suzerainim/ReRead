"use client"

import { useState, useCallback, useEffect } from "react"
import { useSearchParams, useRouter } from "next/navigation"
import { Language, translations } from "@/lib/translations"
import { ReadingView } from "./reading-view"
import { CheckModal } from "./check-modal"
import { SettingsPanel } from "./settings-panel"
import { TableOfContents } from "./table-of-contents"
import { Book, Settings, Menu, Sun, Moon, Library, Home, Heart } from "lucide-react"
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
}

export function Reader() {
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
  })

  const [showSettings, setShowSettings] = useState(false)
  const [showToc, setShowToc] = useState(false)
  const [showCheck, setShowCheck] = useState(false)
  const [currentCheckContent, setCurrentCheckContent] = useState("")
  const [showSupport, setShowSupport] = useState(false)
  const [trialDaysLeft, setTrialDaysLeft] = useState(30)
  const [isAuthenticated, setIsAuthenticated] = useState(false)

  const isOnline = useOnlineStatus()
  const t = translations[settings.language]

  useEffect(() => {
    const checkAuth = async () => {
      const { data: { session } } = await supabase.auth.getSession()
      setIsAuthenticated(!!session)
    }
    checkAuth()
  }, [supabase])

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
          }))
        }
      } catch (err) {
        console.error("Failed to load book:", err)
      }
    }

    loadBook()
  }, [bookId, supabase])

  const handleTimerTrigger = useCallback(() => {
    const contentToAnalyze = state.readContent.join("\n\n")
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
    <div className={`min-h-screen flex flex-col transition-colors duration-500 ${settings.theme === "dark" ? "bg-[#0a0a0b] text-zinc-100" :
      settings.theme === "sepia" ? "bg-[#f4ecd8] text-[#5c4b37]" :
        settings.theme === "night-plus" ? "bg-[#050505] text-[#888888]" :
          "bg-white text-zinc-900"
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

          <div className="flex items-center gap-2">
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
            <Button variant="ghost" size="icon" className="h-9 w-9" onClick={toggleTheme}>
              {settings.theme === "dark" ? <Moon className="w-4 h-4" /> : <Sun className="w-4 h-4" />}
            </Button>
            <Button variant="ghost" size="icon" className="h-9 w-9" onClick={() => setShowSettings(!showSettings)}>
              <Settings className="w-4 h-4" />
            </Button>
          </div>
        </header>
      )}

      {showSettings && (
        <SettingsPanel
          intervalMinutes={state.intervalMinutes}
          onIntervalChange={handleIntervalChange}
          settings={settings}
          onSettingsChange={setSettings}
          onClose={() => setShowSettings(false)}
          trialDaysLeft={trialDaysLeft}
        />
      )}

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
  const chapterPattern = /^(Глава|Chapter|ГЛАВА|CHAPTER)\s*\d+/im
  const lines = text.split("\n")

  const chapters: Chapter[] = []
  let currentChapterContent: string[] = []
  let currentTitle = "Начало"
  let startIndex = 0
  let charIndex = 0

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i]
    const isChapterStart = chapterPattern.test(line.trim())

    if (isChapterStart) {
      if (currentChapterContent.length > 0) {
        chapters.push({
          title: currentTitle,
          content: currentChapterContent.join("\n").trim(),
          startIndex,
          endIndex: charIndex - 1
        })
      }
      currentTitle = line.trim()
      currentChapterContent = []
      startIndex = charIndex
    } else {
      currentChapterContent.push(line)
    }
    charIndex += line.length + 1
  }

  // Final chapter
  if (currentChapterContent.length > 0) {
    chapters.push({
      title: currentTitle,
      content: currentChapterContent.join("\n").trim(),
      startIndex,
      endIndex: charIndex
    })
  }

  // If no chapters were found by pattern, split logically
  if (chapters.length === 0) {
    const words = text.split(/\s+/)
    const wordsPerChapter = 2000
    let wordIdx = 0
    let chapterNum = 1

    while (wordIdx < words.length) {
      const chapterWords = words.slice(wordIdx, wordIdx + wordsPerChapter)
      const content = chapterWords.join(" ")
      chapters.push({
        title: `Часть ${chapterNum}`,
        content,
        startIndex: wordIdx,
        endIndex: wordIdx + chapterWords.length,
      })
      wordIdx += wordsPerChapter
      chapterNum++
    }
  }

  return chapters
}
