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
    // AI Defaults
    modelProvider: "gemini",
    apiKey: "",
    modelName: "",
    autoSummarize: false,
    summaryLength: "medium",
    summaryTone: "educational",
    promptStyle: "standard",
    minWordsForSummary: 500,
    scrollMode: false
  })

  const [showSettings, setShowSettings] = useState(false)
  const [showToc, setShowToc] = useState(false)
  const [showCheck, setShowCheck] = useState(false)
  const [showSupport, setShowSupport] = useState(false)
  const [currentCheckContent, setCurrentCheckContent] = useState("")
  const [isAuthenticated, setIsAuthenticated] = useState(false)
  const [userId, setUserId] = useState<string | null>(null)
  const [trialDaysLeft, setTrialDaysLeft] = useState<number>(5)

  // Trial logic
  useEffect(() => {
    let startedAt = localStorage.getItem("active_reader_trial_start")
    if (!startedAt) {
      startedAt = new Date().toISOString()
      localStorage.setItem("active_reader_trial_start", startedAt)
    }

    const start = new Date(startedAt).getTime()
    const now = new Date().getTime()
    const daysPassed = Math.floor((now - start) / (1000 * 60 * 60 * 24))
    setTrialDaysLeft(Math.max(0, 5 - daysPassed))
  }, [])

  // Load settings from localStorage on mount
  useEffect(() => {
    const saved = localStorage.getItem("reader_settings")
    if (saved) {
      try {
        const parsed = JSON.parse(saved)
        // Merge with defaults to ensure all properties exist
        setSettings(prev => ({ ...prev, ...parsed }))

        // Also apply the theme class to the document
        if (parsed.theme === "dark") {
          document.documentElement.classList.add("dark")
        } else {
          document.documentElement.classList.remove("dark")
        }
      } catch (e) {
        console.error("Failed to parse saved settings", e)
      }
    }
  }, [])

  // Save settings to localStorage and Supabase whenever they change
  useEffect(() => {
    localStorage.setItem("reader_settings", JSON.stringify(settings))

    if (userId) {
      supabase
        .from("user_profiles")
        .upsert({
          id: userId,
          reader_settings: settings
        })
        .then(({ error }: { error: any }) => {
          if (error) console.error("Error saving settings to Supabase:", error.message || error)
        })
    }
  }, [settings, userId])

  // Проверяем авторизацию
  useEffect(() => {
    supabase.auth.getUser().then(({ data: { user } }: { data: { user: any } }) => {
      setIsAuthenticated(!!user)
      setUserId(user?.id || null)
      if (!user) {
        router.push("/")
      } else {
        // Load settings from Supabase
        supabase
          .from("user_profiles")
          .select("reader_settings")
          .eq("id", user.id)
          .single()
          .then(({ data, error }: { data: any, error: any }) => {
            if (data?.reader_settings) {
              setSettings(prev => ({ ...prev, ...data.reader_settings }))
            }
          })
      }
    })
  }, [router])

  // Redirect to library if no book id and not reading
  useEffect(() => {
    if (!bookId && !state.isReading) {
      router.push("/library")
    }
  }, [bookId, state.isReading, router])

  // Загружаем книгу из библиотеки если есть bookId
  const isOnline = useOnlineStatus()

  // Загружаем книгу из библиотеки если есть bookId
  useEffect(() => {
    if (bookId) {
      loadBookFromLibrary(bookId)
    }
  }, [bookId, isOnline]) // Reload if back online, or try cache if offline

  const loadBookFromLibrary = async (id: string) => {
    const cacheKey = `book_cache_${id}`
    const progressKey = `progress_cache_${id}`

    // Try to load from cache first if offline or to show immediate content
    const cachedBookStr = localStorage.getItem(cacheKey)
    if (cachedBookStr) {
      try {
        const cachedBook = JSON.parse(cachedBookStr)
        // If we found a cached book, display it immediately
        setBookStateFromData(cachedBook)
        // Also load cached progress
        const cachedProgress = localStorage.getItem(progressKey)
        if (cachedProgress) {
          const progress = JSON.parse(cachedProgress)
          setState((prev) => ({
            ...prev,
            currentChapterIndex: progress.current_chapter,
            currentPage: progress.current_page,
          }))
        }
        // If offline, stop here (we're good)
        if (!isOnline) return
      } catch (e) {
        console.error("Error loading cached book", e)
      }
    }

    if (!isOnline && !cachedBookStr) {
      // Offline and no cache - nothing we can do, maybe show error state or toast
      return
    }

    const { data: book, error } = await supabase.from("books").select("*").eq("id", id).single()

    if (book) {
      // Save to cache
      try {
        localStorage.setItem(cacheKey, JSON.stringify(book))
      } catch (e) {
        console.error("Cache limit exceeded", e)
      }

      setBookStateFromData(book)

      // Загружаем прогресс
      const { data: progress } = await supabase.from("reading_progress").select("*").eq("book_id", id).single()

      if (progress) {
        try {
          localStorage.setItem(progressKey, JSON.stringify(progress))
        } catch (e) { }

        setState((prev) => ({
          ...prev,
          currentChapterIndex: progress.current_chapter,
          currentPage: progress.current_page,
        }))
      }
    }
  }

  const setBookStateFromData = (book: any) => {
    const chapters = (book.chapters as { title: string; content: string }[]) || []
    setState((prev) => ({
      ...prev,
      text: book.content,
      chapters: chapters.map((ch, i) => ({
        title: ch.title,
        content: ch.content,
        startIndex: i,
        endIndex: i + 1,
      })),
      isReading: true,
      bookTitle: book.title,
      bookAuthor: book.author,
      bookCover: book.cover_url,
      bookId: book.id,
    }))
  }

  const handleTextLoad = useCallback(
    async (
      text: string,
      metadata?: { title: string; author: string; chapters: { title: string; content: string }[]; cover?: string },
    ) => {
      let chapters: Chapter[]

      if (metadata?.chapters && metadata.chapters.length > 0) {
        let charIndex = 0
        chapters = metadata.chapters.map((ch) => {
          const chapter: Chapter = {
            title: ch.title,
            content: ch.content,
            startIndex: charIndex,
            endIndex: charIndex + ch.content.length,
          }
          charIndex += ch.content.length + 1
          return chapter
        })
      } else {
        chapters = parseChapters(text)
      }

      setState((prev) => ({
        ...prev,
        text,
        chapters,
        currentChapterIndex: 0,
        currentPage: 0,
        isReading: true,
        bookTitle: metadata?.title,
        bookAuthor: metadata?.author,
        bookCover: metadata?.cover,
        readContent: [],
      }))

      // Сохраняем в библиотеку если авторизован
      if (isAuthenticated && metadata) {
        const {
          data: { user },
        } = await supabase.auth.getUser()
        if (user) {
          const totalPages = chapters.reduce((acc, ch) => {
            return acc + Math.ceil(ch.content.split(/\s+/).length / settings.wordsPerPage)
          }, 0)

          const { data: book } = await supabase
            .from("books")
            .insert({
              user_id: user.id,
              title: metadata.title,
              author: metadata.author,
              cover_url: metadata.cover,
              content: text,
              chapters: metadata.chapters,
              total_pages: totalPages,
            })
            .select()
            .single()

          if (book) {
            setState((prev) => ({ ...prev, bookId: book.id }))
          }
        }
      }
    },
    [isAuthenticated, settings.wordsPerPage],
  )

  const handlePageRead = useCallback((pageContent: string) => {
    setState((prev) => ({
      ...prev,
      readContent: [...prev.readContent, pageContent],
    }))
  }, [])

  const handleTimerTrigger = useCallback(() => {
    const allReadContent = state.readContent.join("\n\n")
    if (allReadContent.trim()) {
      setCurrentCheckContent(allReadContent)
      setShowCheck(true)
    }
  }, [state.readContent])

  const handleCheckComplete = useCallback(() => {
    setShowCheck(false)
    setState((prev) => ({
      ...prev,
      readContent: [],
    }))
  }, [])

  const handleIntervalChange = useCallback((minutes: number) => {
    setState((prev) => ({ ...prev, intervalMinutes: minutes }))
  }, [])

  const saveProgress = useCallback(async () => {
    if (!state.bookId) return

    // Always save progress locally first
    const progressKey = `progress_cache_${state.bookId}`
    const progressData = {
      book_id: state.bookId,
      current_chapter: state.currentChapterIndex,
      current_page: state.currentPage,
      last_read_at: new Date().toISOString(),
    }
    localStorage.setItem(progressKey, JSON.stringify(progressData))

    if (!isAuthenticated || !isOnline) return

    const {
      data: { user },
    } = await supabase.auth.getUser()
    if (!user) return

    await supabase.from("reading_progress").upsert({
      user_id: user.id,
      ...progressData
    })
  }, [state.bookId, state.currentChapterIndex, state.currentPage, isAuthenticated, isOnline])

  useEffect(() => {
    if (state.bookId) {
      saveProgress()
    }
  }, [state.currentChapterIndex, state.currentPage, saveProgress])

  const handleReset = useCallback(() => {
    setState({
      text: "",
      chapters: [],
      currentChapterIndex: 0,
      currentPage: 0,
      isReading: false,
      intervalMinutes: state.intervalMinutes,
      readContent: [],
    })
    setShowToc(false)
  }, [state.intervalMinutes])

  const toggleTheme = useCallback(() => {
    // ... theme toggle logic remains same or simplified
  }, [])

  const t = translations[settings.language || "ru"]

  return (
    <div className="flex h-screen overflow-hidden">
      {showToc && state.isReading && (
        <TableOfContents
          chapters={state.chapters}
          currentChapterIndex={state.currentChapterIndex}
          onChapterSelect={(index) => {
            setState((prev) => ({ ...prev, currentChapterIndex: index, currentPage: 0 }))
            setShowToc(false)
          }}
          onClose={() => setShowToc(false)}
        />
      )}

      <div className="flex flex-col flex-1 h-screen overflow-hidden">
        {!state.isReading && (
          <header className="flex items-center justify-between px-4 py-2 border-b border-border/50 bg-background/95 backdrop-blur-sm">
            <div className="flex items-center gap-2">
              <div className="flex items-center gap-2">
                <Book className="w-5 h-5 text-primary" />
                <div className="flex flex-col">
                  <span className="text-sm font-medium text-foreground">{state.bookTitle || "ActiveReader"}</span>
                  {state.bookAuthor && <span className="text-xs text-muted-foreground">{state.bookAuthor}</span>}
                </div>
              </div>
            </div>

            <div className="flex items-center gap-1">
              <Button asChild variant="ghost" size="icon" className="h-9 w-9">
                <Link href="/">
                  <Home className="w-4 h-4" />
                </Link>
              </Button>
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
    </div>
  )
}

function parseChapters(text: string): Chapter[] {
  const chapterPattern = /^(Глава|Chapter|ГЛАВА|CHAPTER)\s*\d+/im
  const lines = text.split("\n")

  const chapters: Chapter[] = []
  let currentChapter: { title: string; lines: string[]; startIndex: number } | null = null
  let charIndex = 0

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i]
    const isChapterStart = chapterPattern.test(line.trim())

    if (isChapterStart) {
      if (currentChapter && currentChapter.lines.length > 0) {
        const content = currentChapter.lines.join("\n").trim()
        chapters.push({
          title: currentChapter.title,
          content,
          startIndex: currentChapter.startIndex,
          endIndex: charIndex - 1,
        })
      }
      currentChapter = {
        title: line.trim(),
        lines: [],
        startIndex: charIndex,
      }
    } else if (currentChapter) {
      currentChapter.lines.push(line)
    } else {
      if (!currentChapter) {
        currentChapter = {
          title: "Начало",
          lines: [line],
          startIndex: 0,
        }
      }
    }
    charIndex += line.length + 1
  }

  if (currentChapter && currentChapter.lines.length > 0) {
    const content = currentChapter.lines.join("\n").trim()
    chapters.push({
      title: currentChapter.title,
      content,
      startIndex: currentChapter.startIndex,
      endIndex: charIndex,
    })
  }

  if (chapters.length === 0) {
    const words = text.split(/\s+/)
    const wordsPerChapter = 800
    let wordIndex = 0
    let chapterNum = 1

    while (wordIndex < words.length) {
      const chapterWords = words.slice(wordIndex, wordIndex + wordsPerChapter)
      const content = chapterWords.join(" ")
      chapters.push({
        title: `Часть ${chapterNum}`,
        content,
        startIndex: wordIndex,
        endIndex: wordIndex + chapterWords.length,
      })
      wordIndex += wordsPerChapter
      chapterNum++
    }
  }

  return chapters
}
