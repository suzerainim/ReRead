"use client"

import React, { useState, useEffect, useRef, useMemo, useCallback } from "react"
import type { Chapter, ReaderSettings } from "./reader"
import { Button } from "@/components/ui/button"
import { ChevronLeft, ChevronRight, ChevronUp, ChevronDown, Clock, Pause, Play, ArrowLeft, ArrowRight, List, Bookmark, Search, MoreVertical, X, Plus, Trash2, FileText, Settings, Menu, Check, Heart, Copy } from "lucide-react"

interface ReadingViewProps {
  chapters: Chapter[]
  currentChapterIndex: number
  currentPage: number
  intervalMinutes: number
  settings: ReaderSettings
  bookTitle?: string
  bookAuthor?: string
  bookCover?: string
  onTimerTrigger: () => void
  onChapterChange: (index: number) => void
  onPageChange: (page: number, pageContent?: string) => void
  onToggleSettings?: () => void
  onToggleToc?: () => void
  onClose?: () => void
  onShowSupport?: () => void
  trialDaysLeft: number
}

interface WikiResult {
  title: string
  classic?: string
  modern?: string
  url: string
}

interface Note {
  id: string
  chapterIndex: number
  pageIndex: number
  text: string
  description: string
  createdAt: number
}

interface Bookmark {
  chapterIndex: number
  pageIndex: number
}

// Optimized Paragraph component for fast rendering
const MemoizedParagraph = React.memo(({
  text,
  searchQuery,
  multiHighlights = [],
  theme,
  isMainPage
}: {
  text: string,
  searchQuery: string,
  multiHighlights?: string[],
  theme: string,
  isMainPage?: boolean
}) => {
  const content = useMemo(() => {
    const highlights = [...multiHighlights]
    if (searchQuery.trim()) highlights.push(searchQuery.trim())

    if (highlights.length === 0) return text

    // Sort by length descending to match longer phrases first
    const sorted = highlights.filter(h => h.length > 0).sort((a, b) => b.length - a.length)
    if (sorted.length === 0) return text

    const pattern = `(${sorted.map(h => h.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|')})`
    const regex = new RegExp(pattern, 'gi')

    const parts = text.split(regex)
    return parts.map((part, index) => {
      const lowerPart = part.toLowerCase()
      const isSearchMatch = searchQuery.trim() && lowerPart === searchQuery.trim().toLowerCase()
      const isMultiMatch = multiHighlights.some(h => lowerPart === h.toLowerCase())

      if (isSearchMatch || isMultiMatch) {
        return (
          <mark
            key={index}
            className={`p-0 rounded-sm ring-1 transition-all ${isSearchMatch
              ? "bg-blue-500/40 text-white ring-blue-500/20"
              : "bg-purple-500/30 text-purple-200 ring-purple-500/20"
              }`}
          >
            {part}
          </mark>
        )
      }
      return part
    })
  }, [text, searchQuery, multiHighlights])

  return (
    <p
      className="mb-10 text-justify opacity-90 hover:opacity-100 transition-opacity leading-relaxed"
      style={{
        textIndent: "2em",
        color: theme === "sepia" ? "#5c4b37" : undefined,
      }}
    >
      {content}
    </p>
  )
})

MemoizedParagraph.displayName = "MemoizedParagraph"

export function ReadingView({
  chapters,
  currentChapterIndex,
  currentPage,
  intervalMinutes,
  settings,
  bookTitle,
  bookAuthor,
  bookCover,
  onTimerTrigger,
  onChapterChange,
  onPageChange,
  onToggleSettings,
  onToggleToc,
  onClose,
  onShowSupport,
  trialDaysLeft,
}: ReadingViewProps) {
  const [timeRemaining, setTimeRemaining] = useState(intervalMinutes * 60)
  const [isPaused, setIsPaused] = useState(false)
  const [showControls, setShowControls] = useState(true)
  const [selectedText, setSelectedText] = useState("")
  const [selectionBox, setSelectionBox] = useState<{ top: number; left: number } | null>(null)
  const [wikiData, setWikiData] = useState<WikiResult | null>(null)
  const [activeWikiTab, setActiveWikiTab] = useState<'classic' | 'modern'>('classic')
  const [isWikiLoading, setIsWikiLoading] = useState(false)
  const [showSearch, setShowSearch] = useState(false)
  const [searchQuery, setSearchQuery] = useState("")
  const [searchResults, setSearchResults] = useState<{ chapterIndex: number; pageIndex: number; text: string }[]>([])
  const [currentSearchResultIndex, setCurrentSearchResultIndex] = useState(-1)
  const searchInputRef = useRef<HTMLInputElement>(null)
  const wikiCache = useRef<Record<string, any>>({})
  const [queryParts, setQueryParts] = useState<string[]>([])
  const [isFeatureLocked, setIsFeatureLocked] = useState(false)

  const [notes, setNotes] = useState<Note[]>([])
  const [bookmarks, setBookmarks] = useState<Bookmark[]>([])
  const [isAddingNote, setIsAddingNote] = useState(false)
  const [noteDescription, setNoteDescription] = useState("")
  const [showNotesPanel, setShowNotesPanel] = useState(false)
  const [recapText, setRecapText] = useState<string | null>(null)
  const [isGeneratingRecap, setIsGeneratingRecap] = useState(false)
  const [showRecapModal, setShowRecapModal] = useState(false)

  // Load notes and bookmarks from localStorage
  useEffect(() => {
    if (bookTitle) {
      const savedNotes = localStorage.getItem(`notes-${bookTitle}`)
      if (savedNotes) setNotes(JSON.parse(savedNotes))

      const savedBookmarks = localStorage.getItem(`bookmarks-${bookTitle}`)
      if (savedBookmarks) setBookmarks(JSON.parse(savedBookmarks))
    }
  }, [bookTitle])

  // Save notes and bookmarks to localStorage
  useEffect(() => {
    if (bookTitle) {
      localStorage.setItem(`notes-${bookTitle}`, JSON.stringify(notes))
    }
  }, [notes, bookTitle])

  useEffect(() => {
    if (bookTitle) {
      localStorage.setItem(`bookmarks-${bookTitle}`, JSON.stringify(bookmarks))
    }
  }, [bookmarks, bookTitle])

  const toggleBookmark = useCallback(() => {
    const exists = bookmarks.some(b => b.chapterIndex === currentChapterIndex && b.pageIndex === currentPage)
    if (exists) {
      setBookmarks(prev => prev.filter(b => !(b.chapterIndex === currentChapterIndex && b.pageIndex === currentPage)))
    } else {
      setBookmarks(prev => [...prev, { chapterIndex: currentChapterIndex, pageIndex: currentPage }])
    }
  }, [bookmarks, currentChapterIndex, currentPage])

  const isCurrentPageBookmarked = bookmarks.some(b => b.chapterIndex === currentChapterIndex && b.pageIndex === currentPage)

  const handleAddNote = () => {
    if (!selectedText) return
    setIsAddingNote(true)
    setNoteDescription("")
  }

  const saveNote = () => {
    if (!noteDescription.trim()) return
    const newNote: Note = {
      id: Math.random().toString(36).substr(2, 9),
      chapterIndex: currentChapterIndex,
      pageIndex: currentPage,
      text: selectedText,
      description: noteDescription,
      createdAt: Date.now()
    }
    setNotes(prev => [...prev, newNote])
    setIsAddingNote(false)
    setSelectedText("")
    setSelectionBox(null)
  }

  const deleteNote = (id: string) => {
    setNotes(prev => prev.filter(n => n.id !== id))
  }

  const handleGenerateRecap = async () => {
    if (trialDaysLeft <= 0) {
      setIsFeatureLocked(true)
      return
    }
    setIsGeneratingRecap(true)
    setShowRecapModal(true)
    try {
      // Use current chapter content for recap
      const response = await fetch("/api/recap", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          content: currentChapter?.content?.slice(0, 10000) || ""
        }),
      })
      const data = await response.json()
      setRecapText(data.summary)
    } catch (error) {
      console.error("Recap failed:", error)
      setRecapText("Произошла ошибка при генерации пересказа.")
    } finally {
      setIsGeneratingRecap(false)
    }
  }

  const intervalRef = useRef<NodeJS.Timeout | null>(null)
  const controlsTimeoutRef = useRef<NodeJS.Timeout | null>(null)

  const currentChapter = chapters[currentChapterIndex]

  const pages = useMemo(() => {
    if (!currentChapter) return []

    const paragraphs = currentChapter.content.split("\n").filter((p) => p.trim())
    const pagesArr: string[] = []
    let currentPageText: string[] = []
    let currentWordCount = 0

    // In two-column mode, we need roughly double the words per screen
    const effectiveWordsPerPage = settings.twoColumns ? settings.wordsPerPage * 2 : settings.wordsPerPage

    for (const paragraph of paragraphs) {
      const paragraphWords = paragraph.split(/\s+/).length

      if (currentWordCount + paragraphWords > effectiveWordsPerPage && currentPageText.length > 0) {
        pagesArr.push(currentPageText.join("\n\n"))
        currentPageText = [paragraph]
        currentWordCount = paragraphWords
      } else {
        currentPageText.push(paragraph)
        currentWordCount += paragraphWords
      }
    }

    if (currentPageText.length > 0) {
      pagesArr.push(currentPageText.join("\n\n"))
    }

    return pagesArr.length > 0 ? pagesArr : [currentChapter.content]
  }, [currentChapter, settings.wordsPerPage, settings.twoColumns])

  const currentPageContent = pages[currentPage] || ""
  const totalPages = pages.length

  // Optimize word count calculations with caching
  const chapterStats = useMemo(() => {
    const effectiveWordsPerPage = settings.twoColumns ? settings.wordsPerPage * 2 : settings.wordsPerPage
    return chapters.map(ch => {
      const words = ch.content.split(/\s+/).filter(Boolean).length
      return {
        words,
        pages: Math.ceil(words / effectiveWordsPerPage)
      }
    })
  }, [chapters, settings.wordsPerPage, settings.twoColumns])

  const totalPagesInBook = useMemo(() => {
    return chapterStats.reduce((acc, stats) => acc + stats.pages, 0)
  }, [chapterStats])

  const pagesReadBefore = useMemo(() => {
    return chapterStats.slice(0, currentChapterIndex).reduce((acc, stats) => acc + stats.pages, 0)
  }, [chapterStats, currentChapterIndex])

  const overallProgress = ((pagesReadBefore + currentPage + 1) / (totalPagesInBook || 1)) * 100

  useEffect(() => {
    setTimeRemaining(intervalMinutes * 60)
  }, [intervalMinutes])

  useEffect(() => {
    if (isPaused) {
      if (intervalRef.current) clearInterval(intervalRef.current)
      return
    }

    intervalRef.current = setInterval(() => {
      setTimeRemaining((prev) => {
        if (prev <= 1) {
          // Trigger the callback outside of the state update
          setTimeout(() => onTimerTrigger(), 0)
          return intervalMinutes * 60
        }
        return prev - 1
      })
    }, 1000)

    return () => {
      if (intervalRef.current) clearInterval(intervalRef.current)
    }
  }, [isPaused, intervalMinutes, onTimerTrigger])

  const handleMouseMove = () => {
    setShowControls(true)
    if (controlsTimeoutRef.current) {
      clearTimeout(controlsTimeoutRef.current)
    }
    controlsTimeoutRef.current = setTimeout(() => {
      setShowControls(false)
    }, 3000)
  }

  useEffect(() => {
    return () => {
      if (controlsTimeoutRef.current) clearTimeout(controlsTimeoutRef.current)
    }
  }, [])

  const goToNextPage = useCallback(() => {
    if (currentPage < totalPages - 1) {
      onPageChange(currentPage + 1, currentPageContent)
    } else if (currentChapterIndex < chapters.length - 1) {
      // Переходим к следующей главе
      onPageChange(0, currentPageContent)
      onChapterChange(currentChapterIndex + 1)
    }
  }, [currentPage, totalPages, currentChapterIndex, chapters.length, currentPageContent, onPageChange, onChapterChange])

  const goToPrevPage = useCallback(() => {
    if (currentPage > 0) {
      onPageChange(currentPage - 1)
    } else if (currentChapterIndex > 0) {
      // Переходим к предыдущей главе на последнюю страницу
      const prevChapter = chapters[currentChapterIndex - 1]
      const prevWords = prevChapter.content.split(/\s+/).length
      const effectiveWordsPerPage = settings.twoColumns ? settings.wordsPerPage * 2 : settings.wordsPerPage
      const lastPage = Math.max(0, Math.ceil(prevWords / effectiveWordsPerPage) - 1)
      onChapterChange(currentChapterIndex - 1)
      // Используем setTimeout чтобы дождаться обновления главы
      setTimeout(() => onPageChange(lastPage), 50)
    }
  }, [currentPage, currentChapterIndex, chapters, settings.wordsPerPage, settings.twoColumns, onPageChange, onChapterChange])

  const touchStartX = useRef<number | null>(null)

  const handleTouchStart = (e: React.TouchEvent) => {
    touchStartX.current = e.touches[0].clientX
    setShowControls(true)
  }

  const handleTouchEnd = (e: React.TouchEvent) => {
    if (touchStartX.current === null) return
    const diff = e.changedTouches[0].clientX - touchStartX.current
    if (Math.abs(diff) > 50) {
      if (diff > 0) goToPrevPage()
      else goToNextPage()
    }
    touchStartX.current = null
  }

  const scrollAreaRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      // Don't trigger shortcuts if focus is in an input
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) {
        if (e.key === "Escape") {
          setShowSearch(false)
          setIsAddingNote(false)
          searchInputRef.current?.blur()
        }
        if (e.key === "Enter" && showSearch) {
          e.preventDefault()
          if (e.shiftKey) goToPrevSearchResult()
          else goToNextSearchResult()
        }
        return
      }

      const hk = settings.hotkeys || {
        nextPage: "ArrowRight",
        prevPage: "ArrowLeft",
        search: "f",
        bookmark: "b",
        settings: "s",
        toc: "m",
        notes: "n",
        pause: "p",
      }

      const key = e.key.toLowerCase()
      const hkNext = hk.nextPage.toLowerCase()
      const hkPrev = hk.prevPage.toLowerCase()
      const hkSearch = hk.search.toLowerCase()
      const hkBookmark = hk.bookmark.toLowerCase()
      const hkSettings = hk.settings.toLowerCase()
      const hkToc = hk.toc.toLowerCase()
      const hkNotes = hk.notes.toLowerCase()
      const hkPause = hk.pause.toLowerCase()

      if (e.key === hk.nextPage || key === hkNext) {
        e.preventDefault()
        goToNextPage()
      } else if (e.key === hk.prevPage || key === hkPrev) {
        e.preventDefault()
        goToPrevPage()
      } else if (key === hkSearch || e.key === "/" || (e.ctrlKey && key === "f")) {
        e.preventDefault()
        setShowSearch(true)
      } else if (key === hkBookmark) {
        e.preventDefault()
        toggleBookmark()
      } else if (key === hkSettings) {
        e.preventDefault()
        onToggleSettings?.()
      } else if (key === hkToc || (hk.toc === "m" && (key === "t" || key === "T"))) {
        e.preventDefault()
        onToggleToc?.()
      } else if (key === hkNotes) {
        e.preventDefault()
        setShowNotesPanel((prev) => !prev)
      } else if (key === hkPause) {
        e.preventDefault()
        setIsPaused((prev) => !prev)
      } else if (e.key === "Escape") {
        setShowSearch(false)
        setShowNotesPanel(false)
      } else if (e.key === " ") {
        // Space for next page if not at the bottom
        const scrollContainer = scrollAreaRef.current
        if (scrollContainer) {
          const isAtBottom =
            Math.abs(scrollContainer.scrollHeight - scrollContainer.clientHeight - scrollContainer.scrollTop) < 10
          if (isAtBottom) {
            e.preventDefault()
            goToNextPage()
          }
        }
      }
    }
    window.addEventListener("keydown", handleKeyDown)
    return () => window.removeEventListener("keydown", handleKeyDown)
  }, [goToNextPage, goToPrevPage, onToggleSettings, onToggleToc, toggleBookmark, showSearch])

  // Handle Text Selection
  useEffect(() => {
    let timeoutId: NodeJS.Timeout;

    const handleSelectionChange = () => {
      // Clear previous timeout to debounce selection events
      if (timeoutId) clearTimeout(timeoutId);

      timeoutId = setTimeout(() => {
        const selection = window.getSelection();
        const text = selection?.toString().trim();

        if (text && text.length > 0) {
          const wordCount = text.split(/\s+/).length;
          // Increased limit to 20 words to allow quoting
          if (wordCount <= 20) {
            try {
              const range = selection?.getRangeAt(0);
              const rect = range?.getBoundingClientRect();
              if (rect && rect.width > 0) {
                setSelectedText(text);
                setSelectionBox({
                  top: rect.top + window.scrollY - 45,
                  left: rect.left + rect.width / 2
                });
                return;
              }
            } catch (e) {
              // Range might be invalid during some selection changes
            }
          }
        }

        // If we reach here, either no text is selected or it's too long
        // But we don't clear immediately to allow clicking the buttons
      }, 100);
    };

    const handleGlobalClick = (e: MouseEvent | TouchEvent) => {
      const target = e.target as HTMLElement;
      if (!target.closest('.selection-box-trigger') && !window.getSelection()?.toString().trim()) {
        setSelectedText("");
        setSelectionBox(null);
      }
    };

    document.addEventListener("selectionchange", handleSelectionChange);
    document.addEventListener("mousedown", handleGlobalClick);
    document.addEventListener("touchstart", handleGlobalClick);

    return () => {
      document.removeEventListener("selectionchange", handleSelectionChange);
      document.removeEventListener("mousedown", handleGlobalClick);
      document.removeEventListener("touchstart", handleGlobalClick);
      if (timeoutId) clearTimeout(timeoutId);
    };
  }, []);

  const handleWikiLookup = async () => {
    if (!selectedText) return
    const term = selectedText.trim()
    if (!term) return

    setIsWikiLoading(true)
    setActiveWikiTab('classic') // Reset to first tab
    try {
      const res = await fetch(`/api/wiki-lookup?term=${encodeURIComponent(term)}`)
      const data = await res.json()
      if (!data.error) {
        setWikiData(data)
      }
    } catch (err) {
      console.error(err)
    } finally {
      setIsWikiLoading(false)
      // Keep selected text so it can still be quoted or saved as note after closing wiki
      setSelectionBox(null)
    }
  }

  // Debounce search to prevent UI lag on large books
  useEffect(() => {
    const timer = setTimeout(() => {
      if (!searchQuery.trim()) {
        setSearchResults([])
        setCurrentSearchResultIndex(-1)
        return
      }

      const results: { chapterIndex: number; pageIndex: number; text: string }[] = []
      const effectiveWordsPerPage = settings.twoColumns ? settings.wordsPerPage * 2 : settings.wordsPerPage

      chapters.forEach((chapter, chIndex) => {
        const paragraphs = chapter.content.split("\n").filter((p) => p.trim())
        let currentPageText: string[] = []
        let currentWordCount = 0
        let pageIdx = 0

        paragraphs.forEach((paragraph) => {
          const words = paragraph.split(/\s+/).length
          if (currentWordCount + words > effectiveWordsPerPage && currentPageText.length > 0) {
            const content = currentPageText.join("\n\n")
            if (content.toLowerCase().includes(searchQuery.toLowerCase())) {
              results.push({ chapterIndex: chIndex, pageIndex: pageIdx, text: content })
            }
            currentPageText = [paragraph]
            currentWordCount = words
            pageIdx++
          } else {
            currentPageText.push(paragraph)
            currentWordCount += words
          }
        })

        if (currentPageText.length > 0) {
          const content = currentPageText.join("\n\n")
          if (content.toLowerCase().includes(searchQuery.toLowerCase())) {
            results.push({ chapterIndex: chIndex, pageIndex: pageIdx, text: content })
          }
        }
      })

      setSearchResults(results)
      if (results.length > 0) {
        setCurrentSearchResultIndex(0)
        // Optionally jump to first result
      }
    }, 400) // 400ms delay

    return () => clearTimeout(timer)
  }, [searchQuery, chapters, settings.wordsPerPage, settings.twoColumns])

  const handleSearchChange = (query: string) => {
    setSearchQuery(query)
  }

  const goToNextSearchResult = () => {
    if (searchResults.length === 0) return
    const nextIdx = (currentSearchResultIndex + 1) % searchResults.length
    setCurrentSearchResultIndex(nextIdx)
    onChapterChange(searchResults[nextIdx].chapterIndex)
    onPageChange(searchResults[nextIdx].pageIndex)
  }

  const goToPrevSearchResult = () => {
    if (searchResults.length === 0) return
    const prevIdx = (currentSearchResultIndex - 1 + searchResults.length) % searchResults.length
    setCurrentSearchResultIndex(prevIdx)
    onChapterChange(searchResults[prevIdx].chapterIndex)
    onPageChange(searchResults[prevIdx].pageIndex)
  }

  useEffect(() => {
    if (showSearch) {
      setTimeout(() => searchInputRef.current?.focus(), 100)
    }
  }, [showSearch])

  const formatTime = (seconds: number) => {
    const mins = Math.floor(seconds / 60)
    const secs = seconds % 60
    return `${mins}:${secs.toString().padStart(2, "0")}`
  }

  const getThemeStyles = () => {
    if (settings.theme === "sepia") {
      return { backgroundColor: "#f4ecd8", color: "#5c4b37" }
    }
    if (settings.theme === "dark") {
      return { backgroundColor: "#111111", color: "#d1d1d1" }
    }
    return {}
  }

  return (
    <div
      className="flex flex-col h-full overflow-hidden"
      style={getThemeStyles()}
      onMouseMove={handleMouseMove}
      onTouchStart={handleTouchStart}
      onTouchEnd={handleTouchEnd}
    >
      {/* Top Header */}
      <div
        className={`
          h-12 px-2 sm:h-10 sm:px-4 flex items-center justify-between border-b border-white/5 bg-background/40 backdrop-blur-md z-50
          transition-opacity duration-500 shrink-0
          ${showControls ? "opacity-100" : "opacity-0 pointer-events-none"}
        `}
      >
        {/* Left Side: Navigation & TOC */}
        <div className="flex items-center gap-0.5 sm:gap-1">
          <Button variant="ghost" size="icon" className="h-8 w-8 sm:h-7 sm:w-7 text-gray-400 hover:text-white" onClick={onClose}>
            <ArrowLeft className="w-4 h-4 sm:w-3.5 sm:h-3.5" />
          </Button>
          <div className="h-4 w-px bg-white/10 mx-0.5" />
          <Button variant="ghost" size="icon" className="h-8 w-8 sm:h-7 sm:w-7 text-gray-400 hover:text-white" onClick={goToPrevPage}>
            <ArrowLeft className="w-4 h-4 sm:w-3.5 sm:h-3.5" />
          </Button>
          <Button variant="ghost" size="icon" className="h-8 w-8 sm:h-7 sm:w-7 text-gray-400 hover:text-white" onClick={goToNextPage}>
            <ArrowRight className="w-4 h-4 sm:w-3.5 sm:h-3.5" />
          </Button>
          <div className="h-4 w-px bg-white/10 mx-0.5" />
          <Button
            variant="ghost"
            size="icon"
            className="h-8 w-8 sm:h-7 sm:w-7 text-gray-400 hover:text-white"
            onClick={onToggleToc}
            title="Оглавление"
          >
            <Menu className="w-4 h-4 sm:w-3.5 sm:h-3.5" />
          </Button>
        </div>
        {/* Right Side: Tools & Timer */}
        <div className="flex items-center gap-0.5 sm:gap-1">
          <Button
            variant="ghost"
            size="icon"
            className={`h-8 w-8 sm:h-7 sm:w-7 transition-colors ${showNotesPanel ? 'text-purple-400 bg-purple-500/10' : 'text-gray-400 hover:text-white'}`}
            onClick={() => setShowNotesPanel(!showNotesPanel)}
            title="Заметки"
          >
            <List className="w-4 h-4 sm:w-3.5 sm:h-3.5" />
          </Button>

          <Button
            variant="ghost"
            size="icon"
            className="h-8 w-8 sm:h-7 sm:w-7 text-rose-400/80 hover:text-rose-400"
            onClick={onShowSupport}
            title="Поддержать"
          >
            <Heart className="w-4 h-4 sm:w-3.5 sm:h-3.5 fill-current" />
          </Button>

          <Button
            variant="ghost"
            size="icon"
            className={`h-8 w-8 sm:h-7 sm:w-7 transition-colors ${showRecapModal ? 'text-amber-400 bg-amber-500/10' : 'text-gray-400 hover:text-white'}`}
            onClick={handleGenerateRecap}
            title="AI Пересказ"
          >
            <FileText className="w-4 h-4 sm:w-3.5 sm:h-3.5" />
          </Button>

          <div className="hidden sm:flex items-center gap-2 border-r border-white/10 pr-3 mr-1">
            <Clock className="w-3 h-3 text-gray-500" />
            <span className="text-[10px] font-mono text-gray-500">{formatTime(timeRemaining)}</span>
          </div>

          <Button
            variant="ghost"
            size="icon"
            className={`h-8 w-8 sm:h-7 sm:w-7 transition-colors ${showSearch ? 'text-blue-500 bg-blue-500/10' : 'text-gray-400 hover:text-white'}`}
            onClick={() => setShowSearch(!showSearch)}
            title="Поиск"
          >
            <Search className="w-4 h-4 sm:w-3.5 sm:h-3.5" />
          </Button>

          <Button
            variant="ghost"
            size="icon"
            className="h-8 w-8 sm:h-7 sm:w-7 text-gray-400 hover:text-white"
            onClick={onToggleSettings}
            title="Настройки"
          >
            <Settings className="w-4 h-4 sm:w-3.5 sm:h-3.5" />
          </Button>
        </div>

        <span className="hidden lg:inline-block text-[9px] text-gray-500 font-medium ml-1 whitespace-nowrap">
          {pagesReadBefore + currentPage + 1} / {totalPagesInBook}
        </span>
      </div>

      {/* Main Content Area */}
      <div className="flex-1 flex overflow-hidden relative">
        {/* Navigation Zones - Discrete on Mobile, Visible on Desktop */}
        <div
          className={`
            absolute left-0 top-0 bottom-0 w-[12%] sm:w-[6%] z-30 cursor-pointer group flex items-center justify-center transition-all duration-500
            ${showControls ? "opacity-100" : "opacity-0 sm:opacity-100"}
          `}
          onClick={(e) => { e.stopPropagation(); goToPrevPage(); }}
        >
          <div className="relative flex items-center justify-center">
            <div className="w-1.5 h-24 sm:w-2.5 sm:h-40 bg-white/10 sm:bg-white/5 rounded-full transition-all duration-300 backdrop-blur-sm group-hover:bg-white/20 sm:group-hover:bg-white/40" />
            <ChevronLeft className="absolute w-5 h-5 text-white/40 group-hover:text-white/80 transition-all duration-300" />
          </div>
        </div>

        <div
          className={`
            absolute right-0 top-0 bottom-0 w-[12%] sm:w-[6%] z-30 cursor-pointer group flex items-center justify-center transition-all duration-500
            ${showControls ? "opacity-100" : "opacity-0 sm:opacity-100"}
          `}
          onClick={(e) => { e.stopPropagation(); goToNextPage(); }}
        >
          <div className="relative flex items-center justify-center">
            <div className="w-1.5 h-24 sm:w-2.5 sm:h-40 bg-white/10 sm:bg-white/5 rounded-full transition-all duration-300 backdrop-blur-sm group-hover:bg-white/20 sm:group-hover:bg-white/40" />
            <ChevronRight className="absolute w-5 h-5 text-white/40 group-hover:text-white/80 transition-all duration-300" />
          </div>
        </div>

        {/* Bookmark Ribbon */}
        <button
          onClick={toggleBookmark}
          className={`absolute top-0 right-10 cursor-pointer transition-all duration-700 ease-[cubic-bezier(0.23,1,0.32,1)] z-60 group
            ${isCurrentPageBookmarked ? 'h-40' : 'h-10 -translate-y-4 hover:translate-y-0 opacity-40 hover:opacity-100'}
          `}
          aria-label="Toggle Bookmark"
        >
          <div className="relative w-10 h-full bg-linear-to-b from-red-600 to-red-700 shadow-2xl flex flex-col items-center pt-5">
            <Bookmark className={`w-5 h-5 text-white/90 transition-transform duration-500 ${isCurrentPageBookmarked ? 'scale-110 fill-white/20' : 'scale-90 group-hover:scale-100'}`} />
            <div
              className="absolute bottom-0 left-0 w-full h-5"
              style={{
                clipPath: "polygon(0 0, 100% 0, 50% 100%)",
                backgroundColor: "inherit"
              }}
            />
          </div>
        </button>

        {/* Scrollable Text Area */}
        <div ref={scrollAreaRef} className="flex-1 overflow-y-auto px-4 lg:px-16 py-6 lg:py-12 custom-scrollbar">
          <div className="max-w-400 mx-auto min-h-full">
            <div
              key={`${currentChapterIndex}-${currentPage}`}
              className="animate-page-turn"
              style={{
                fontSize: `${settings.fontSize}px`,
                lineHeight: settings.lineHeight,
                fontWeight: settings.fontWeight,
                fontFamily: settings.fontFamily === "serif" ? "Merriweather, serif" : "Inter, sans-serif",
              }}
            >
              {currentPage === 0 && (
                <h1
                  className="font-bold mb-12 leading-tight"
                  style={{
                    fontSize: `${settings.fontSize + 12}px`,
                    fontWeight: settings.fontWeight + 200 > 900 ? 900 : settings.fontWeight + 200,
                    color: settings.theme === "sepia" ? "#3d3226" : "#ffffff",
                    columnSpan: "all",
                  }}
                >
                  {currentChapter?.title}
                </h1>
              )}

              <article
                className="cursor-default selection:bg-blue-500/20 reading-article"
                style={{
                  columnCount: settings.twoColumns ? 2 : 1,
                  columnGap: "6rem",
                  columnRule: settings.twoColumns ? "1px solid rgba(255,255,255,0.06)" : "none",
                  textAlign: "justify",
                  textJustify: "inter-word",
                  hyphens: "auto",
                }}
              >
                <div className="space-y-6">
                  {currentPageContent.split("\n\n").map((paragraph, i) => (
                    paragraph.trim() && (
                      <MemoizedParagraph
                        key={i}
                        text={paragraph}
                        searchQuery={searchQuery}
                        multiHighlights={queryParts}
                        theme={settings.theme}
                      />
                    )
                  ))}
                </div>
              </article>
            </div>
          </div>
        </div>

        {/* Feature Locked Modal */}
        {isFeatureLocked && (
          <div className="absolute inset-0 z-100 flex items-center justify-center bg-background/80 backdrop-blur-md">
            <div className="max-w-sm w-full p-8 bg-card border border-border rounded-3xl shadow-2xl text-center space-y-6 animate-in zoom-in-95 duration-300">
              <div className="w-16 h-16 bg-blue-500/10 rounded-2xl flex items-center justify-center mx-auto">
                <FileText className="w-8 h-8 text-blue-500" />
              </div>
              <div>
                <h3 className="text-xl font-bold">Пробный период завершен</h3>
                <p className="text-sm text-muted-foreground mt-2 leading-relaxed">
                  Функция глубокого пересказа глав через AI доступна только в Премиум версии.
                </p>
              </div>
              <Button
                onClick={() => setIsFeatureLocked(false)}
                className="w-full bg-blue-600 hover:bg-blue-700 h-12 rounded-xl"
              >
                Понятно
              </Button>
              <p className="text-[10px] text-muted-foreground">
                Поиск определений и чтение остаются бесплатными навсегда.
              </p>
            </div>
          </div>
        )}

        {/* Cover Area (Desktop only on page 1) */}
        {bookCover && currentChapterIndex === 0 && currentPage === 0 && (
          <div className="hidden lg:flex w-[30%] h-full items-center justify-center p-8 bg-black/5 border-l border-white/5 shrink-0">
            <img
              src={bookCover}
              alt="Cover"
              className="max-h-[85vh] w-auto shadow-3xl rounded-sm"
            />
          </div>
        )}
      </div>

      {/* Bottom Progress Bar */}
      <div className="h-0.5 w-full bg-white/5 relative shrink-0">
        <div
          className="h-full bg-blue-500/60 transition-all duration-700"
          style={{ width: `${overallProgress}%` }}
        />
      </div>

      {/* Modals & Floating Elements */}
      {/* Search Bar */}
      {
        showSearch && (
          <div className="fixed top-12 left-1/2 -translate-x-1/2 z-110 w-full max-w-lg px-4 animate-in fade-in slide-in-from-top-2">
            <div className="bg-[#1c1c1e]/90 backdrop-blur-2xl border border-white/10 rounded-2xl shadow-3xl p-1.5 flex items-center gap-2">
              <div className="flex-1 relative">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-white/40" />
                <input
                  ref={searchInputRef}
                  type="text"
                  placeholder="Найти в книге..."
                  className="w-full bg-white/5 border-none h-9 pl-10 pr-10 rounded-xl text-sm text-white outline-none"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Escape') setShowSearch(false)
                    if (e.key === 'Enter') {
                      e.preventDefault()
                      if (e.shiftKey) goToPrevSearchResult()
                      else goToNextSearchResult()
                    }
                  }}
                />
                {searchQuery && (
                  <button
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-white/20 hover:text-white/40"
                    onClick={() => setSearchQuery("")}
                  >
                    <X className="w-3 h-3" />
                  </button>
                )}
              </div>

              {searchResults.length > 0 && (
                <div className="flex items-center gap-0.5 px-2 border-l border-white/10 ml-1">
                  <span className="text-[10px] font-mono text-white/40 mr-2 whitespace-nowrap min-w-25 text-center">
                    {currentSearchResultIndex + 1} / {searchResults.length}
                  </span>
                  <Button variant="ghost" size="icon" className="h-7 w-7 text-white/40 hover:text-white" onClick={goToPrevSearchResult}>
                    <ChevronUp className="w-4 h-4" />
                  </Button>
                  <Button variant="ghost" size="icon" className="h-7 w-7 text-white/40 hover:text-white" onClick={goToNextSearchResult}>
                    <ChevronDown className="w-4 h-4" />
                  </Button>
                </div>
              )}

              <Button variant="ghost" size="icon" className="h-8 w-8 text-white/40 hover:text-white" onClick={() => setShowSearch(false)}>
                <X className="w-4 h-4" />
              </Button>
            </div>
          </div>
        )
      }

      {/* Floating Query Bar */}
      {
        queryParts.length > 0 && (
          <div className="fixed top-8 left-1/2 -translate-x-1/2 z-100 flex animate-in slide-in-from-top-4 fade-in">
            <div className="bg-black/80 backdrop-blur-2xl border border-white/10 rounded-2xl px-4 py-2 flex items-center gap-3 shadow-2xl">
              <div className="flex items-center gap-1.5 overflow-x-auto max-w-sm no-scrollbar">
                {queryParts.map((part, idx) => (
                  <div key={idx} className="flex items-center gap-1 bg-blue-500/20 border border-blue-500/30 rounded-lg px-2 py-1 text-[11px] text-blue-300">
                    {part}
                    <button onClick={() => setQueryParts(prev => prev.filter((_, i) => i !== idx))}>
                      <X className="w-3 h-3 hover:text-white" />
                    </button>
                  </div>
                ))}
              </div>
              <button
                className="text-[11px] font-bold text-blue-400 hover:text-blue-300 uppercase px-2"
                onClick={() => {
                  const combined = queryParts.join(" ")
                  window.open(`https://www.google.com/search?q=${encodeURIComponent(combined)}`, "_blank")
                }}
              >
                Найти все
              </button>
            </div>
          </div>
        )
      }

      {/* Selection Tooltip */}
      {
        selectionBox?.top && (
          <div
            className="fixed z-100 -translate-x-1/2 animate-in fade-in zoom-in duration-200"
            style={{ top: selectionBox?.top, left: selectionBox?.left }}
          >
            <div className="flex items-center bg-[#1c1c1e]/95 backdrop-blur-2xl border border-white/10 rounded-xl shadow-2xl overflow-hidden h-10 selection-box-trigger">
              <button
                onClick={handleWikiLookup}
                className="px-4 h-full text-[12px] font-bold text-white hover:bg-white/10 transition-colors flex items-center gap-2"
              >
                <Search className="w-3.5 h-3.5 text-blue-400" />
                Справка
              </button>
              <div className="w-px h-4 bg-white/20" />
              <button
                className="px-4 h-full text-[12px] font-bold text-purple-400 hover:bg-white/10 transition-colors flex items-center gap-2"
                onClick={handleAddNote}
              >
                <Plus className="w-3.5 h-3.5" />
                Заметка
              </button>
              <div className="w-px h-4 bg-white/20" />
              <button
                className="px-4 h-full text-[12px] font-bold text-emerald-400 hover:bg-white/10 transition-colors flex items-center gap-2"
                onClick={() => {
                  navigator.clipboard.writeText(selectedText)
                  // Visual feedback
                  const btn = document.getElementById('copy-quote-btn')
                  if (btn) {
                    const originalContent = btn.innerHTML
                    btn.innerHTML = '<span class="flex items-center gap-1"><svg class="w-3.5 h-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"></polyline></svg> Готово</span>'
                    setTimeout(() => {
                      btn.innerHTML = originalContent
                      setSelectedText("")
                      setSelectionBox(null)
                    }, 1000)
                  } else {
                    setSelectedText("")
                    setSelectionBox(null)
                  }
                }}
                id="copy-quote-btn"
              >
                <Copy className="w-3.5 h-3.5" />
                Цитата
              </button>
            </div>
          </div>
        )
      }

      {/* Wiki Modal with Tabs */}
      {
        (wikiData || isWikiLoading) && (
          <div className="fixed inset-0 z-110 flex items-center justify-center p-4 bg-black/60 backdrop-blur-md animate-in fade-in">
            <div className="bg-[#1c1c1e] border border-white/10 w-full max-w-sm rounded-4xl shadow-3xl overflow-hidden ring-1 ring-white/5">
              <div className="p-4 border-b border-white/5 flex items-center justify-between bg-white/2">
                <span className="text-[10px] uppercase font-black text-white/40 ml-4 tracking-[0.2em]">Справка</span>
                <Button variant="ghost" size="icon" className="h-8 w-8 rounded-full hover:bg-white/5" onClick={() => setWikiData(null)}>
                  <X className="w-4 h-4 text-white/60" />
                </Button>
              </div>

              {!isWikiLoading && wikiData && (
                <div className="flex p-1 bg-white/5 mx-6 mt-6 rounded-xl border border-white/5">
                  <button
                    onClick={() => setActiveWikiTab('classic')}
                    className={`flex-1 py-2 text-[11px] font-bold rounded-lg transition-all ${activeWikiTab === 'classic' ? 'bg-white/10 text-white shadow-lg' : 'text-white/40 hover:text-white/60'}`}
                  >
                    КЛАССИКА
                  </button>
                  <button
                    onClick={() => setActiveWikiTab('modern')}
                    className={`flex-1 py-2 text-[11px] font-bold rounded-lg transition-all ${activeWikiTab === 'modern' ? 'bg-white/10 text-white shadow-lg' : 'text-white/40 hover:text-white/60'}`}
                  >
                    СОВРЕМЕННОСТЬ
                  </button>
                </div>
              )}

              <div className="p-8 pt-6">
                {isWikiLoading ? (
                  <div className="flex flex-col items-center py-12 gap-4">
                    <div className="w-8 h-8 border-3 border-blue-500/20 border-t-blue-500 rounded-full animate-spin" />
                    <p className="text-xs text-white/40 animate-pulse">Анализ термина...</p>
                  </div>
                ) : (
                  <div className="space-y-6">
                    <h3 className="text-xl font-black text-white leading-tight">{wikiData?.title}</h3>
                    <div className="animate-in fade-in slide-in-from-bottom-2 duration-500">
                      <p className="text-[14px] text-white/70 leading-relaxed max-h-64 overflow-y-auto pr-2 custom-scrollbar font-medium">
                        {activeWikiTab === 'classic' ? wikiData?.classic : wikiData?.modern}
                      </p>
                    </div>
                    <Button asChild className="w-full bg-white/5 hover:bg-white/10 border border-white/10 h-11 rounded-2xl font-bold transition-all hover:scale-[1.02]">
                      <a href={wikiData?.url} target="_blank" rel="noopener noreferrer">Википедия</a>
                    </Button>
                  </div>
                )}
              </div>
            </div>
          </div>
        )
      }

      {/* Recap Modal */}
      {
        showRecapModal && (
          <div className="fixed inset-0 z-120 flex items-center justify-center p-4 bg-black/60 backdrop-blur-md animate-in fade-in">
            <div className="bg-[#1c1c1e] border border-white/10 w-full max-w-2xl rounded-3xl shadow-3xl overflow-hidden flex flex-col max-h-[85vh]">
              <div className="p-3 border-b border-white/5 flex items-center justify-between">
                <div className="flex items-center gap-2 ml-2">
                  <FileText className="w-4 h-4 text-amber-400" />
                  <span className="text-[10px] uppercase font-bold text-white/40 tracking-widest">Анализ AI</span>
                </div>
                <Button variant="ghost" size="icon" className="h-7 w-7 rounded-full" onClick={() => setShowRecapModal(false)}>
                  <X className="w-4 h-4 text-white/60" />
                </Button>
              </div>
              <div className="flex-1 overflow-y-auto p-8 custom-scrollbar">
                {isGeneratingRecap ? (
                  <div className="flex flex-col items-center justify-center py-20 gap-4">
                    <div className="w-8 h-8 border-2 border-amber-500/20 border-t-amber-500 rounded-full animate-spin" />
                    <p className="text-sm text-white/60">Анализирую главу...</p>
                  </div>
                ) : (
                  <div className="text-white/90 leading-relaxed whitespace-pre-wrap font-serif text-base">
                    {recapText}
                  </div>
                )}
              </div>
              {!isGeneratingRecap && (
                <div className="p-3 border-t border-white/5 bg-white/2 flex justify-end">
                  <Button onClick={() => setShowRecapModal(false)} className="bg-amber-600 hover:bg-amber-500 h-8 text-xs font-bold rounded-lg px-6">
                    Понятно
                  </Button>
                </div>
              )}
            </div>
          </div>
        )
      }

      {/* Add Note Modal */}
      {
        isAddingNote && (
          <div className="fixed inset-0 z-120 flex items-center justify-center p-4 bg-black/60 backdrop-blur-md animate-in fade-in">
            <div className="bg-[#1c1c1e] border border-white/10 w-full max-w-md rounded-3xl shadow-3xl overflow-hidden">
              <div className="p-4 border-b border-white/5 flex items-center justify-between">
                <span className="text-[10px] font-bold text-white/40 uppercase">Новая заметка</span>
                <Button variant="ghost" size="icon" className="h-7 w-7 rounded-full" onClick={() => setIsAddingNote(false)}>
                  <X className="w-4 h-4 text-white/60" />
                </Button>
              </div>
              <div className="p-6 space-y-4">
                <div className="bg-white/5 p-3 rounded-xl border border-white/5 text-xs text-white/60 italic leading-relaxed">
                  "{selectedText}"
                </div>
                <textarea
                  className="w-full bg-white/5 border border-white/10 rounded-xl p-3 text-sm text-white min-h-24 outline-none focus:ring-1 focus:ring-purple-500/50 resize-none"
                  placeholder="Ваши мысли..."
                  value={noteDescription}
                  onChange={(e) => setNoteDescription(e.target.value)}
                  autoFocus
                />
                <div className="flex gap-2">
                  <Button variant="ghost" className="flex-1 h-10 rounded-xl" onClick={() => setIsAddingNote(false)}>Отмена</Button>
                  <Button className="flex-1 bg-purple-600 hover:bg-purple-500 h-10 rounded-xl text-white" onClick={saveNote}>Сохранить</Button>
                </div>
              </div>
            </div>
          </div>
        )
      }

      {/* Notes Panel Component stays at the end of ReadingView */}
      {
        showNotesPanel && (
          <div className="fixed inset-y-0 right-0 w-80 bg-[#1c1c1e] border-l border-white/10 z-100 shadow-3xl animate-in slide-in-from-right duration-300 flex flex-col">
            <div className="p-4 border-b border-white/5 flex items-center justify-between shrink-0">
              <span className="text-xs font-bold text-white/60">МАТЕРИАЛЫ</span>
              <Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => setShowNotesPanel(false)}>
                <X className="w-4 h-4" />
              </Button>
            </div>

            <div className="flex-1 overflow-y-auto p-4 space-y-8 no-scrollbar pb-20">
              {/* Bookmarks Section */}
              <section>
                <h4 className="text-[10px] font-bold text-white/30 uppercase tracking-widest mb-4">Закладки</h4>
                {bookmarks.length === 0 ? (
                  <p className="text-[11px] text-white/20 italic">Нет закладок</p>
                ) : (
                  <div className="grid grid-cols-2 gap-2">
                    {bookmarks.map((b, i) => (
                      <button
                        key={i}
                        onClick={() => { onChapterChange(b.chapterIndex); onPageChange(b.pageIndex); }}
                        className="bg-white/5 p-2.5 rounded-xl text-[10px] text-white/60 hover:bg-white/10 border border-white/5 text-left transition-all group"
                      >
                        <div className="flex items-center gap-1.5 mb-1">
                          <Bookmark className="w-3 h-3 text-red-500 fill-red-500/20" />
                          <span>Стр. {b.pageIndex + 1}</span>
                        </div>
                        <p className="text-[9px] text-white/30 truncate">Глава {b.chapterIndex + 1}</p>
                      </button>
                    ))}
                  </div>
                )}
              </section>

              {/* Notes Section */}
              <section>
                <h4 className="text-[10px] font-bold text-white/30 uppercase tracking-widest mb-4">Заметки</h4>
                {notes.length === 0 ? (
                  <p className="text-[11px] text-white/20 italic">Нет заметок</p>
                ) : (
                  <div className="space-y-4">
                    {notes.map(note => (
                      <div key={note.id} className="p-3.5 bg-white/5 rounded-2xl border border-white/5 group relative">
                        <div className="flex justify-between items-start mb-2">
                          <p className="text-[9px] text-white/20 uppercase font-bold tracking-tighter">Стр. {note.pageIndex + 1}</p>
                          <button onClick={() => deleteNote(note.id)} className="opacity-0 group-hover:opacity-100 p-1 text-red-500/50 hover:text-red-500 transition-all">
                            <Trash2 className="w-3 h-3" />
                          </button>
                        </div>
                        <p className="text-[11px] text-white/60 italic line-clamp-2 mb-2 border-l-2 border-purple-500/30 pl-2 leading-relaxed">
                          "{note.text}"
                        </p>
                        <p className="text-[13px] text-white/90 font-medium leading-relaxed">{note.description}</p>
                      </div>
                    ))}
                  </div>
                )}
              </section>
            </div>
          </div>
        )
      }
    </div >
  )
}
