"use client"

import React, { useState, useEffect, useRef, useMemo, useCallback } from "react"
import type { Chapter, ReaderSettings } from "./reader"
import {
  ChevronRight, ChevronLeft,
  Bookmark
} from "lucide-react"
import { useTTS } from "@/hooks/use-tts"
import { translations } from "@/lib/translations"
import { NotesPanel } from "./reading/notes-panel"
import { ReadingHeader } from "./reading/reading-header"
import { WikiModal, WikiResult } from "./reading/wiki-modal"
import { PerformanceWidget } from "@/components/performance-widget"
import { FeatureLockedModal } from "./reading/feature-locked-modal"
import { RecapModal } from "./reading/recap-modal"
import { NoteModal } from "./reading/note-modal"
import { ExitWarningModal } from "./reading/exit-warning-modal"
import { SelectionTooltip } from "./reading/selection-tooltip"
import { FloatingQueryBar } from "./reading/floating-query-bar"
import { MemoizedParagraph } from "./reading/paragraph"
import type { Note, Bookmark as BookmarkType } from "./reading/types"

interface ReadingViewProps {
  chapters: Chapter[]
  currentChapterIndex: number
  currentPage: number
  intervalMinutes: number
  settings: ReaderSettings
  bookTitle?: string
  bookAuthor?: string
  bookCover?: string
  onTimerTrigger: (content?: string) => void
  onChapterChange: (index: number) => void
  onPageChange: (page: number, pageContent?: string) => void
  onToggleSettings?: () => void
  onToggleToc?: () => void
  onClose?: () => void
  onShowSupport?: () => void
  trialDaysLeft: number
  sessionSeconds: number
  totalSeconds: number
  bookId?: string
}

// Adaptive Styles Helper for Night+ XL
const getAdaptiveStyles = (fontSize: number, lineHeight: number) => {
  let finalLineHeight = lineHeight
  let maxWidth = "65ch"

  if (fontSize > 24) {
    finalLineHeight = Math.max(lineHeight, 1.7)
    maxWidth = "55ch"
  }
  if (fontSize > 30) {
    finalLineHeight = Math.max(lineHeight, 1.8)
    maxWidth = "45ch"
  }

  return { lineHeight: finalLineHeight, maxWidth }
}

/**
 * Prepares text for TTS by replacing image markers and tags with silent space-fillers
 * to maintain character indices while preventing the speech engine from reading them.
 */
export function prepareTextForSpeech(text: string) {
  if (!text) return "";
  return text
    .replace(/IMG:data:[^;]+;base64,[A-Za-z0-9+/=]+/g, " ")
    .replace(/<img[^>]*>/g, " ")
    .replace(/&nbsp;/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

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
  sessionSeconds,
  totalSeconds,
  bookId,
}: ReadingViewProps) {
  const [showExitWarning, setShowExitWarning] = useState(false)
  const t = translations[settings.language || "ru"].reader
  const {
    isPlaying,
    isBuffering,
    toggle,
    stop,
    play,
    currentCharIndex,
    availableVoices,
    downloadAudio,
    canDownload,
    playbackRate,
    setPlaybackRate,
    tempoMode,
    setTempoMode
  } = useTTS()
  const [voiceId, setVoiceId] = useState("21m00Tcm4TlvDq8ikWAM")
  const [showVoicePicker, setShowVoicePicker] = useState(false)
  const [showSpeedPicker, setShowSpeedPicker] = useState(false)

  const [isPaused, setIsPaused] = useState(false)
  const [showControls, setShowControls] = useState(true)
  const [selectedText, setSelectedText] = useState("")
  const [selectionBox, setSelectionBox] = useState<{ top: number; left: number; paragraphOffset?: number } | null>(null)
  const [wikiData, setWikiData] = useState<WikiResult | null>(null)
  const [isWikiLoading, setIsWikiLoading] = useState(false)
  const [showSearch, setShowSearch] = useState(false)
  const [searchQuery, setSearchQuery] = useState("")
  const [searchResults, setSearchResults] = useState<{ chapterIndex: number; pageIndex: number; text: string }[]>([])
  const [currentSearchResultIndex, setCurrentSearchResultIndex] = useState(-1)
  const searchInputRef = useRef<HTMLInputElement>(null)
  const [queryParts, setQueryParts] = useState<string[]>([])
  const [isFeatureLocked, setIsFeatureLocked] = useState(false)
  const lastScrollTop = useRef(0)

  const [notes, setNotes] = useState<Note[]>([])
  const [bookmarks, setBookmarks] = useState<BookmarkType[]>([])
  const speechStartOffsetRef = useRef(0)
  const [isAddingNote, setIsAddingNote] = useState(false)
  const [noteDescription, setNoteDescription] = useState("")
  const [showNotesPanel, setShowNotesPanel] = useState(false)
  const [recapText, setRecapText] = useState<string | null>(null)
  const [isGeneratingRecap, setIsGeneratingRecap] = useState(false)
  const [showRecapModal, setShowRecapModal] = useState(false)
  const [flipDirection, setFlipDirection] = useState<'next' | 'prev' | null>(null)
  const [savedWords, setSavedWords] = useState<any[]>([])
  const isSyncingScroll = useRef(false)
  const isJumpingRef = useRef(false)
  const intervalRef = useRef<NodeJS.Timeout | null>(null)
  const controlsTimeoutRef = useRef<NodeJS.Timeout | null>(null)
  const isAutoReadingRef = useRef(false)

  // --- Virtualization State & Logic ---
  interface VirtualBlock {
    id: string
    chapterIndex: number
    content: string
    type: 'title' | 'paragraph' | 'cover'
    offsetInChapter: number
    estimatedHeight: number
  }

  const [virtualBlocks, setVirtualBlocks] = useState<VirtualBlock[]>([])
  const [scrollTop, setScrollTop] = useState(0)
  const [viewportHeight, setViewportHeight] = useState(0)
  const [blockHeights, setBlockHeights] = useState<Record<string, number>>({})
  const rowCache = useRef<Record<string, number>>({})

  // Background processing for virtual blocks
  useEffect(() => {
    if (!chapters.length) return

    const worker = new Worker(new URL('./workers/reader-processor.worker.ts', import.meta.url))

    worker.onmessage = (e) => {
      if (e.data.status === 'success') {
        setVirtualBlocks(e.data.blocks)
        setBlockHeights({})
        rowCache.current = {}
      }
    };

    worker.postMessage({
      chapters,
      bookTitle,
      fontSize: settings.fontSize,
      lineHeight: settings.lineHeight,
      fontFamily: settings.fontFamily
    })

    return () => worker.terminate()
  }, [chapters, bookTitle, settings.fontSize, settings.lineHeight, settings.fontFamily])

  const blockOffsets = useMemo(() => {
    const offsets = new Float32Array(virtualBlocks.length + 1)
    let total = 0
    for (let i = 0; i < virtualBlocks.length; i++) {
      offsets[i] = total
      total += blockHeights[virtualBlocks[i].id] || virtualBlocks[i].estimatedHeight
    }
    offsets[virtualBlocks.length] = total
    return offsets
  }, [virtualBlocks, blockHeights])

  const { virtualItems, totalHeight, activeChapterIndex } = useMemo(() => {
    const total = blockOffsets[virtualBlocks.length]
    let activeCh = currentChapterIndex

    const BUFFER = 1500
    const visibleStart = Math.max(0, scrollTop - BUFFER)
    const visibleEnd = Math.min(total, scrollTop + viewportHeight + BUFFER)

    let startIndex = 0
    let low = 0
    let high = virtualBlocks.length - 1
    while (low <= high) {
      const mid = (low + high) >> 1
      if (blockOffsets[mid] <= visibleStart) {
        startIndex = mid
        low = mid + 1
      } else {
        high = mid - 1
      }
    }

    const items = []
    for (let i = startIndex; i < virtualBlocks.length; i++) {
      const start = blockOffsets[i]
      const height = blockOffsets[i + 1] - start

      if (start > visibleEnd) break

      items.push({
        ...virtualBlocks[i],
        start,
        height
      })

      if (start <= scrollTop + 100 && start + height > scrollTop + 100) {
        activeCh = virtualBlocks[i].chapterIndex
      }
    }

    return { virtualItems: items, totalHeight: total, activeChapterIndex: activeCh }
  }, [virtualBlocks, blockOffsets, scrollTop, viewportHeight, currentChapterIndex])

  useEffect(() => {
    if (settings.scrollMode && activeChapterIndex !== currentChapterIndex && !isSyncingScroll.current) {
      onChapterChange(activeChapterIndex)
    }
  }, [activeChapterIndex, currentChapterIndex, onChapterChange, settings.scrollMode])

  const measureBlock = useCallback((id: string, node: HTMLDivElement | null) => {
    if (node) {
      const h = node.getBoundingClientRect().height
      if (rowCache.current[id] !== h) {
        rowCache.current[id] = h
        setBlockHeights(prev => ({ ...prev, [id]: h }))
      }
    }
  }, [])

  useEffect(() => {
    if (bookTitle) {
      const savedNotes = localStorage.getItem(`notes-${bookTitle}`)
      if (savedNotes) setNotes(JSON.parse(savedNotes))

      const savedBookmarks = localStorage.getItem(`bookmarks-${bookTitle}`)
      if (savedBookmarks) setBookmarks(JSON.parse(savedBookmarks))
    }
  }, [bookTitle])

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

  const handleSaveWord = useCallback((word: string, definition: string) => {
    const newWord = {
      id: Math.random().toString(36).substr(2, 9),
      word,
      definition,
      bookId,
      bookTitle,
      timestamp: Date.now()
    }
    const history = JSON.parse(localStorage.getItem("saved_words") || "[]")
    history.push(newWord)
    localStorage.setItem("saved_words", JSON.stringify(history))
    alert("Слово сохранено в словарь!")
  }, [bookId, bookTitle])

  const handleGenerateRecap = async () => {
    if (trialDaysLeft <= 0) {
      setIsFeatureLocked(true)
      return
    }
    setIsGeneratingRecap(true)
    setShowRecapModal(true)
    try {
      const response = await fetch("/api/recap", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          content: chapters[currentChapterIndex]?.content?.slice(0, 10000) || "",
          aiSettings: settings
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

  const currentChapter = chapters[currentChapterIndex]

  const getScrollReadingSource = useCallback(() => {
    if (!currentChapter || !settings.scrollMode) return { text: "", offset: 0 }

    let currentY = 0
    let startCharOffset = 0
    const BUFFER_TOP = 50

    for (const block of virtualBlocks) {
      const height = blockHeights[block.id] || block.estimatedHeight
      if (currentY + height > scrollTop + BUFFER_TOP) {
        if (block.chapterIndex === currentChapterIndex) {
          startCharOffset = block.offsetInChapter
          break
        }
      }
      currentY += height
    }

    const slicedText = currentChapter.content?.slice(startCharOffset, startCharOffset + 10000) || ""
    return { text: slicedText, offset: startCharOffset }
  }, [currentChapter, currentChapterIndex, virtualBlocks, blockHeights, scrollTop, settings.scrollMode])

  const paginateContent = useCallback((content: string, effectiveWordsPerPage: number) => {
    const paragraphs = content.split("\n").filter((p) => p.trim())
    const pagesArr: string[] = []
    let currentPageText: string[] = []
    let currentWordCount = 0

    paragraphs.forEach((paragraph) => {
      const isImage = paragraph.startsWith("IMG:") || paragraph.includes("<img")

      if (isImage) {
        if (currentWordCount + 50 > effectiveWordsPerPage && currentPageText.length > 0) {
          pagesArr.push(currentPageText.join("\n\n"))
          currentPageText = [paragraph]
          currentWordCount = 50
        } else {
          currentPageText.push(paragraph)
          currentWordCount += 50
        }
        return
      }

      const words = paragraph.split(/\s+/)
      let wordIdx = 0

      while (wordIdx < words.length) {
        const remainingOnPage = effectiveWordsPerPage - currentWordCount
        const chunk = words.slice(wordIdx, wordIdx + remainingOnPage)

        if (chunk.length === 0 && currentPageText.length > 0) {
          pagesArr.push(currentPageText.join("\n\n"))
          currentPageText = []
          currentWordCount = 0
          continue
        }

        currentPageText.push(chunk.join(" "))
        currentWordCount += chunk.length
        wordIdx += chunk.length

        if (currentWordCount >= effectiveWordsPerPage) {
          pagesArr.push(currentPageText.join("\n\n"))
          currentPageText = []
          currentWordCount = 0
        }
      }
    })

    if (currentPageText.length > 0) {
      pagesArr.push(currentPageText.join("\n\n"))
    }
    return pagesArr
  }, [])

  const pages = useMemo(() => {
    if (!currentChapter) return []
    const effectiveWordsPerPage = settings.twoColumns ? settings.wordsPerPage * 2 : settings.wordsPerPage
    return paginateContent(currentChapter.content || "", effectiveWordsPerPage)
  }, [currentChapter, settings.wordsPerPage, settings.twoColumns, paginateContent])

  const currentPageContent = pages[currentPage] || ""
  const totalPages = pages.length

  const chapterStats = useMemo(() => {
    const effectiveWordsPerPage = settings.twoColumns ? settings.wordsPerPage * 2 : settings.wordsPerPage
    return chapters.map(ch => {
      const chapterPages = paginateContent(ch.content || "", effectiveWordsPerPage)
      return {
        pages: chapterPages.length || 1
      }
    })
  }, [chapters, settings.wordsPerPage, settings.twoColumns, paginateContent])

  const totalPagesInBook = useMemo(() => {
    return chapterStats.reduce((acc, stats) => acc + stats.pages, 0)
  }, [chapterStats])

  const pagesReadBefore = useMemo(() => {
    return chapterStats.slice(0, currentChapterIndex).reduce((acc, stats) => acc + stats.pages, 0)
  }, [chapterStats, currentChapterIndex])

  const overallProgress = ((pagesReadBefore + currentPage + 1) / (totalPagesInBook || 1)) * 100

  const { viewCurrentPage, viewTotalPages } = useMemo(() => {
    if (!settings.scrollMode) {
      return {
        viewCurrentPage: pagesReadBefore + currentPage + 1,
        viewTotalPages: totalPagesInBook
      }
    }

    const vHeight = viewportHeight || (typeof window !== 'undefined' ? window.innerHeight : 800)
    const totalVirtual = Math.ceil(totalHeight / vHeight) || 1
    const currentVirtual = Math.floor((scrollTop + vHeight * 0.3) / vHeight) + 1

    return {
      viewCurrentPage: Math.min(currentVirtual, totalVirtual),
      viewTotalPages: totalVirtual
    }
  }, [settings.scrollMode, pagesReadBefore, currentPage, totalPagesInBook, totalHeight, viewportHeight, scrollTop])

  useEffect(() => {
    if (isPaused) {
      if (intervalRef.current) clearInterval(intervalRef.current)
      return
    }

    intervalRef.current = setInterval(() => {
      onTimerTrigger(currentPageContent)
    }, intervalMinutes * 60 * 1000)

    return () => {
      if (intervalRef.current) clearInterval(intervalRef.current)
    }
  }, [isPaused, intervalMinutes, onTimerTrigger, currentPageContent])

  const handleMouseMove = () => {
    setShowControls(true)
    if (controlsTimeoutRef.current) {
      clearTimeout(controlsTimeoutRef.current)
    }
    controlsTimeoutRef.current = setTimeout(() => {
      setShowControls(false)
    }, 3000)
  }

  const goToNextPage = useCallback(() => {
    if (currentPage < totalPages - 1) {
      if (settings.pageTurnAnimation) setFlipDirection('next')
      onPageChange(currentPage + 1, currentPageContent)
    } else if (currentChapterIndex < chapters.length - 1) {
      if (settings.pageTurnAnimation) setFlipDirection('next')
      onChapterChange(currentChapterIndex + 1)
    }
  }, [currentPage, totalPages, currentChapterIndex, chapters.length, currentPageContent, onPageChange, onChapterChange, settings.pageTurnAnimation])

  const handleSafeClose = useCallback(() => {
    const goalMet = sessionSeconds >= (settings.dailyGoalMinutes * 60)
    if (!goalMet && sessionSeconds > 60) {
      setShowExitWarning(true)
    } else {
      onClose?.()
    }
  }, [sessionSeconds, settings.dailyGoalMinutes, onClose])

  const goToPrevPage = useCallback(() => {
    if (currentPage > 0) {
      if (settings.pageTurnAnimation) setFlipDirection('prev')
      onPageChange(currentPage - 1)
    } else if (currentChapterIndex > 0) {
      const prevChapter = chapters[currentChapterIndex - 1]
      const prevWords = prevChapter.content?.split(/\s+/).length || 0
      const effectiveWordsPerPage = settings.twoColumns ? settings.wordsPerPage * 2 : settings.wordsPerPage
      const lastPage = Math.max(0, Math.ceil(prevWords / effectiveWordsPerPage) - 1)
      if (settings.pageTurnAnimation) setFlipDirection('prev')
      onChapterChange(currentChapterIndex - 1)
      setTimeout(() => onPageChange(lastPage), 50)
    }
  }, [currentPage, currentChapterIndex, chapters, settings.wordsPerPage, settings.twoColumns, onPageChange, onChapterChange, settings.pageTurnAnimation])

  const handleDoubleClickParagraph = useCallback((offsetInChapter: number, wordOffset: number = 0) => {
    if (!currentChapter) return

    const totalOffset = offsetInChapter + wordOffset
    isJumpingRef.current = true

    stop()
    isAutoReadingRef.current = true
    speechStartOffsetRef.current = totalOffset

    const handleAutoContinue = () => {
      if (!settings.scrollMode) {
        goToNextPage()
      } else if (currentChapterIndex < chapters.length - 1) {
        onChapterChange(currentChapterIndex + 1)
      }
    }

    const textToPlay = currentChapter.content.slice(totalOffset, totalOffset + 10000)
    play(prepareTextForSpeech(textToPlay), voiceId, handleAutoContinue)
  }, [currentChapter, stop, play, voiceId, settings.scrollMode, chapters.length, currentChapterIndex, onChapterChange, goToNextPage])

  const handleDiscreteNavigation = useCallback((dir: 'next' | 'prev') => {
    if (showSearch || isAddingNote || showRecapModal) return

    if (settings.scrollMode) {
      const container = scrollAreaRef.current;
      if (container) {
        const scrollAmount = container.clientHeight * 0.9;
        container.scrollBy({ top: dir === 'next' ? scrollAmount : -scrollAmount, behavior: 'smooth' });
      }
    } else {
      if (dir === 'next') goToNextPage();
      else goToPrevPage();
    }
  }, [settings.scrollMode, showSearch, isAddingNote, showRecapModal, goToNextPage, goToPrevPage]);

  const touchStartX = useRef<number | null>(null)

  const handleTouchStart = (e: React.TouchEvent) => {
    touchStartX.current = e.touches[0].clientX
    setShowControls(true)
  }

  const handleTouchEnd = (e: React.TouchEvent) => {
    if (touchStartX.current === null) return
    const diff = e.changedTouches[0].clientX - touchStartX.current
    if (Math.abs(diff) > 50) {
      if (diff > 0) handleDiscreteNavigation('prev')
      else handleDiscreteNavigation('next')
    }
    touchStartX.current = null
  }

  const goToNextSearchResult = useCallback(() => {
    if (searchResults.length === 0) return
    const nextIdx = (currentSearchResultIndex + 1) % searchResults.length
    setCurrentSearchResultIndex(nextIdx)
    onChapterChange(searchResults[nextIdx].chapterIndex)
    onPageChange(searchResults[nextIdx].pageIndex)
  }, [searchResults, currentSearchResultIndex, onChapterChange, onPageChange])

  const goToPrevSearchResult = useCallback(() => {
    if (searchResults.length === 0) return
    const prevIdx = (currentSearchResultIndex - 1 + searchResults.length) % searchResults.length
    setCurrentSearchResultIndex(prevIdx)
    onChapterChange(searchResults[prevIdx].chapterIndex)
    onPageChange(searchResults[prevIdx].pageIndex)
  }, [searchResults, currentSearchResultIndex, onChapterChange, onPageChange])

  const scrollAreaRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement || e.target instanceof HTMLButtonElement) {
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
      if (e.key === hk.nextPage || key === hk.nextPage.toLowerCase()) {
        e.preventDefault()
        handleDiscreteNavigation('next')
      } else if (e.key === hk.prevPage || key === hk.prevPage.toLowerCase()) {
        e.preventDefault()
        handleDiscreteNavigation('prev')
      } else if (key === hk.search.toLowerCase() || e.key === "/" || (e.ctrlKey && key === "f")) {
        e.preventDefault()
        setShowSearch(true)
      } else if (key === hk.bookmark.toLowerCase()) {
        e.preventDefault()
        toggleBookmark()
      } else if (key === hk.settings.toLowerCase()) {
        e.preventDefault()
        onToggleSettings?.()
      } else if (key === hk.toc.toLowerCase() || (hk.toc === "m" && (key === "t" || key === "T"))) {
        e.preventDefault()
        onToggleToc?.()
      } else if (key === hk.notes.toLowerCase()) {
        e.preventDefault()
        setShowNotesPanel((prev) => !prev)
      } else if (key === hk.pause.toLowerCase()) {
        e.preventDefault()
        setIsPaused((prev) => !prev)
      } else if (e.key === "Escape") {
        setShowSearch(false)
        setShowNotesPanel(false)
      }
    }

    const handleWheel = (e: WheelEvent) => {
      if (isAddingNote || showSearch || showRecapModal || showNotesPanel || isFeatureLocked) return
      if (settings.scrollMode) return

      const target = e.target as HTMLElement
      if (target?.closest('.no-book-scroll, button, input, [role="menu"], .custom-scrollbar')) return

      if (Math.abs(e.deltaY) > 50) {
        if (e.deltaY > 0) handleDiscreteNavigation('next')
        else handleDiscreteNavigation('prev')
      }
    }

    window.addEventListener("keydown", handleKeyDown)
    window.addEventListener("wheel", handleWheel)

    return () => {
      window.removeEventListener("keydown", handleKeyDown)
      window.removeEventListener("wheel", handleWheel)
    }
  }, [handleDiscreteNavigation, toggleBookmark, onToggleSettings, onToggleToc, settings.hotkeys, settings.scrollMode, isAddingNote, showSearch, showRecapModal, showNotesPanel, isFeatureLocked, goToNextSearchResult, goToPrevSearchResult])

  useEffect(() => {
    const handleContainerClick = (e: MouseEvent) => {
      const target = e.target as HTMLElement
      if (target.closest('.nav-zone, button, .selection-box-trigger, input, textarea, a')) return
      setShowControls(prev => !prev)
    }

    const container = scrollAreaRef.current
    container?.addEventListener("click", handleContainerClick)
    return () => container?.removeEventListener("click", handleContainerClick)
  }, [])

  useEffect(() => {
    if (!scrollAreaRef.current) return
    setViewportHeight(scrollAreaRef.current.clientHeight)
    const resizeObserver = new ResizeObserver(entries => {
      for (const entry of entries) {
        setViewportHeight(entry.contentRect.height)
      }
    })
    resizeObserver.observe(scrollAreaRef.current)
    return () => resizeObserver.disconnect()
  }, [])

  useEffect(() => {
    if (!scrollAreaRef.current) return
    if (!settings.scrollMode) {
      scrollAreaRef.current.scrollTop = 0
    } else {
      if (activeChapterIndex !== currentChapterIndex && !isSyncingScroll.current) {
        let targetY = 0
        for (const block of virtualBlocks) {
          if (block.chapterIndex === currentChapterIndex) break
          targetY += blockHeights[block.id] || block.estimatedHeight
        }
        isSyncingScroll.current = true
        scrollAreaRef.current.scrollTop = targetY
        setScrollTop(targetY)
        const timer = setTimeout(() => { isSyncingScroll.current = false }, 150)
        return () => clearTimeout(timer)
      }
    }
  }, [currentPage, currentChapterIndex, settings.scrollMode, virtualBlocks, blockHeights, activeChapterIndex])

  useEffect(() => {
    let timeoutId: NodeJS.Timeout;
    const handleSelectionChange = () => {
      if (timeoutId) clearTimeout(timeoutId);
      timeoutId = setTimeout(() => {
        const selection = window.getSelection();
        const text = selection?.toString().trim();
        if (text && text.length > 0) {
          const wordCount = text.split(/\s+/).length;
          if (wordCount <= 20) {
            try {
              const range = selection?.getRangeAt(0);
              const rect = range?.getBoundingClientRect();
              if (rect && rect.width > 0) {
                const container = range?.startContainer?.parentElement?.closest('.paragraph-wrapper');
                const pOffStr = container?.getAttribute('data-offset');
                const pOff = pOffStr ? parseInt(pOffStr) : undefined;
                const tooltipWidth = 320;
                const padding = 16;
                let topPos = rect.top - 70;
                let leftPos = rect.left + rect.width / 2;
                if (leftPos - tooltipWidth / 2 < padding) {
                  leftPos = padding + tooltipWidth / 2;
                } else if (leftPos + tooltipWidth / 2 > window.innerWidth - padding) {
                  leftPos = window.innerWidth - padding - tooltipWidth / 2;
                }
                if (topPos < 80) {
                  topPos = rect.bottom + 20;
                }
                setSelectedText(text);
                setSelectionBox({ top: topPos, left: leftPos, paragraphOffset: pOff });
                return;
              }
            } catch (e) { }
          }
        }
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
    setSelectionBox(null)
    setIsWikiLoading(true)
    try {
      const res = await fetch(`/api/wiki-lookup?term=${encodeURIComponent(term)}&lang=${settings.language}`)
      const data = await res.json()
      if (!data.error) setWikiData(data)
    } catch (err) {
      console.error(err)
    } finally {
      setIsWikiLoading(false)
      setSelectedText("")
    }
  }

  const handlePlaySelection = useCallback(() => {
    if (!selectedText) return
    stop()
    play(prepareTextForSpeech(selectedText), voiceId)
    setSelectionBox(null)
    setSelectedText("")
  }, [selectedText, stop, play, voiceId])

  useEffect(() => {
    if (isAutoReadingRef.current) {
      if (isJumpingRef.current) {
        isJumpingRef.current = false
        return
      }
      const handleAutoContinue = () => {
        if (!settings.scrollMode) {
          if (currentPage < totalPages - 1 || currentChapterIndex < chapters.length - 1) {
            goToNextPage();
          } else {
            isAutoReadingRef.current = false;
          }
        } else {
          if (currentChapterIndex < chapters.length - 1) {
            onChapterChange(currentChapterIndex + 1);
          } else {
            isAutoReadingRef.current = false;
          }
        }
      }
      if (settings.scrollMode) {
        const { text, offset } = getScrollReadingSource()
        if (text) {
          speechStartOffsetRef.current = offset
          play(prepareTextForSpeech(text), voiceId, handleAutoContinue)
        }
      } else if (currentPageContent) {
        speechStartOffsetRef.current = 0
        play(prepareTextForSpeech(currentPageContent), voiceId, handleAutoContinue)
      }
    }
  }, [currentPage, currentChapterIndex, voiceId, settings.scrollMode, getScrollReadingSource, currentPageContent, play, chapters.length, goToNextPage, onChapterChange]);

  useEffect(() => {
    if (!isPlaying && isAutoReadingRef.current) isAutoReadingRef.current = false
  }, [isPlaying])

  useEffect(() => {
    if (!isPlaying || !scrollAreaRef.current) return
    const activeElement = scrollAreaRef.current.querySelector('[style*="background-color: rgba(59, 130, 246, 0.08)"]')
      || scrollAreaRef.current.querySelector('[style*="background-color: rgba(34, 211, 238, 0.1)"]')
    if (activeElement) {
      activeElement.scrollIntoView({ behavior: 'smooth', block: 'center' })
    }
  }, [currentCharIndex, isPlaying])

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
        const paragraphs = chapter.content?.split("\n").filter((p) => p.trim()) || []
        let currentPText: string[] = []
        let currentWCount = 0
        let pageIdx = 0
        paragraphs.forEach((paragraph) => {
          const isImage = paragraph.startsWith("IMG:") || paragraph.includes("<img")
          const words = isImage ? 50 : paragraph.split(/\s+/).length
          if (currentWCount + words > effectiveWordsPerPage && currentPText.length > 0) {
            const content = currentPText.join("\n\n")
            if (content.toLowerCase().includes(searchQuery.toLowerCase())) {
              results.push({ chapterIndex: chIndex, pageIndex: pageIdx, text: content })
            }
            currentPText = [paragraph]
            currentWCount = words
            pageIdx++
          } else {
            currentPText.push(paragraph)
            currentWCount += words
          }
        })
        if (currentPText.length > 0) {
          const content = currentPText.join("\n\n")
          if (content.toLowerCase().includes(searchQuery.toLowerCase())) {
            results.push({ chapterIndex: chIndex, pageIndex: pageIdx, text: content })
          }
        }
      })
      setSearchResults(results)
      if (results.length > 0) setCurrentSearchResultIndex(0)
    }, 400)
    return () => clearTimeout(timer)
  }, [searchQuery, chapters, settings.wordsPerPage, settings.twoColumns])

  useEffect(() => {
    if (showSearch) setTimeout(() => searchInputRef.current?.focus(), 100)
  }, [showSearch])

  const getThemeStyles = () => {
    if (settings.theme === "sepia") return { backgroundColor: "#f4ecd8", color: "#5c4b37" }
    if (settings.theme === "dark") return { backgroundColor: "#111111", color: "#d1d1d1" }
    if (settings.theme === "night-plus") return { backgroundColor: "#020202", color: "#D0D0D0" }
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
      {settings.showPerformance && <PerformanceWidget />}

      <ReadingHeader
        t={t}
        showControls={showControls}
        showSearch={showSearch}
        setShowSearch={setShowSearch}
        searchInputRef={searchInputRef}
        searchQuery={searchQuery}
        setSearchQuery={setSearchQuery}
        searchResults={searchResults}
        currentSearchResultIndex={currentSearchResultIndex}
        goToPrevSearchResult={goToPrevSearchResult}
        goToNextSearchResult={goToNextSearchResult}
        handleSafeClose={handleSafeClose}
        onToggleToc={onToggleToc || (() => { })}
        currentChapterIndex={currentChapterIndex}
        chapters={chapters}
        showNotesPanel={showNotesPanel}
        setShowNotesPanel={setShowNotesPanel}
        onShowSupport={onShowSupport || (() => { })}
        handleGenerateRecap={handleGenerateRecap}
        canDownload={canDownload}
        downloadAudio={downloadAudio}
        showSpeedPicker={showSpeedPicker}
        setShowSpeedPicker={setShowSpeedPicker}
        playbackRate={playbackRate}
        setPlaybackRate={setPlaybackRate}
        tempoMode={tempoMode}
        setTempoMode={(val: string) => setTempoMode(val as any)}
        onToggleSettings={onToggleSettings || (() => { })}
        sessionSeconds={sessionSeconds}
        dailyGoalMinutes={settings.dailyGoalMinutes}
        isPlaying={isPlaying}
        availableVoices={availableVoices}
        voiceId={voiceId}
        setVoiceId={setVoiceId}
        showVoicePicker={showVoicePicker}
        setShowVoicePicker={setShowVoicePicker}
        onVoiceChange={(id) => {
          setVoiceId(id);
          setShowVoicePicker(false);
          if (isPlaying) {
            play(prepareTextForSpeech(settings.scrollMode ? (currentChapter?.content || "") : currentPageContent), id, undefined, true);
          }
        }}
      />

      <div className="sticky top-0 z-40 w-full h-7 bg-black/60 backdrop-blur-md border-b border-white/5 flex items-center justify-between px-10 text-[9px] uppercase tracking-widest text-white/20 font-medium select-none pointer-events-none">
        <div className="truncate max-w-[60%]">
          {currentChapter?.title || "Reading"}
        </div>
        <div className="flex items-center gap-4">
          <span className="hidden sm:inline opacity-50">{bookTitle}</span>
          <span className="text-white/50 bg-white/5 px-2 py-0.5 rounded-sm">
            {settings.scrollMode ? (
              <>Экран {viewCurrentPage} из {viewTotalPages}</>
            ) : (
              <>Страница {viewCurrentPage} из {viewTotalPages}</>
            )}
          </span>
        </div>
      </div>

      <div className="flex-1 flex overflow-hidden relative">
        <div
          className={`nav-zone absolute left-0 top-0 bottom-0 w-12 sm:w-16 z-30 cursor-pointer group flex items-center justify-center transition-all duration-500 ${showControls ? "opacity-100" : "opacity-0 sm:opacity-100"}`}
          onClick={(e) => { e.stopPropagation(); handleDiscreteNavigation('prev'); }}
        >
          <div className="relative flex items-center justify-center">
            <div className="w-1.5 h-24 sm:w-2 sm:h-40 bg-white/10 sm:bg-white/5 rounded-full transition-all duration-300 backdrop-blur-sm group-hover:bg-white/20 sm:group-hover:bg-white/40" />
            <ChevronLeft className="absolute w-4 h-4 sm:w-5 sm:h-5 text-white/40 group-hover:text-white/80 transition-all duration-300" />
          </div>
        </div>

        <div
          className={`nav-zone absolute right-0 top-0 bottom-0 w-12 sm:w-16 z-30 cursor-pointer group flex items-center justify-center transition-all duration-500 ${showControls ? "opacity-100" : "opacity-0 sm:opacity-100"}`}
          onClick={(e) => { e.stopPropagation(); handleDiscreteNavigation('next'); }}
        >
          <div className="relative flex items-center justify-center">
            <div className="w-1.5 h-24 sm:w-2 sm:h-40 bg-white/10 sm:bg-white/5 rounded-full transition-all duration-300 backdrop-blur-sm group-hover:bg-white/20 sm:group-hover:bg-white/40" />
            <ChevronRight className="absolute w-4 h-4 sm:w-5 sm:h-5 text-white/40 group-hover:text-white/80 transition-all duration-300" />
          </div>
        </div>

        <button
          onClick={toggleBookmark}
          className={`absolute top-0 right-10 cursor-pointer transition-all duration-700 ease-[cubic-bezier(0.23,1,0.32,1)] z-60 group ${isCurrentPageBookmarked ? 'h-40' : 'h-10 -translate-y-4 hover:translate-y-0 opacity-40 hover:opacity-100'}`}
          aria-label="Toggle Bookmark"
        >
          <div className="relative w-10 h-full bg-linear-to-b from-red-600 to-red-700 shadow-2xl flex flex-col items-center pt-5">
            <Bookmark className={`w-5 h-5 text-white/90 transition-transform duration-500 ${isCurrentPageBookmarked ? 'scale-110 fill-white/20' : 'scale-90 group-hover:scale-100'}`} />
            <div className="absolute bottom-0 left-0 w-full h-5" style={{ clipPath: "polygon(0 0, 100% 0, 50% 100%)", backgroundColor: "inherit" }} />
          </div>
        </button>

        <div
          ref={scrollAreaRef}
          className={`flex-1 overflow-y-auto px-6 sm:px-8 lg:px-12 py-2 lg:py-4 custom-scrollbar ${settings.scrollMode ? "scroll-smooth" : ""}`}
          onScroll={(e) => {
            const target = e.currentTarget
            const newScrollTop = target.scrollTop
            requestAnimationFrame(() => {
              if (Math.abs(lastScrollTop.current - newScrollTop) > 0.5) {
                lastScrollTop.current = newScrollTop
                setScrollTop(newScrollTop)
              }
            })
          }}
          style={{ overscrollBehaviorY: 'contain', WebkitOverflowScrolling: 'touch' }}
        >
          <div className="max-w-500 mx-auto min-h-full" style={settings.scrollMode ? {} : { height: '100%' }}>
            {settings.scrollMode ? (
              <div key="virtual-ribbon" className="relative w-full" style={{ height: totalHeight }}>
                {virtualItems.map((item) => (
                  <div
                    key={item.id}
                    className="absolute top-0 left-0 w-full"
                    style={{ transform: `translateY(${item.start}px)` }}
                    ref={(el) => measureBlock(item.id, el as HTMLDivElement)}
                  >
                    {item.type === 'cover' && (
                      <div className="flex flex-col lg:flex-row gap-8 items-start mb-12 min-h-[50vh] max-w-4xl mx-auto pt-10">
                        <div className="flex-1 space-y-6">
                          <div className="space-y-2">
                            <h1 className="text-3xl sm:text-5xl font-black tracking-tight text-white leading-none">{bookTitle}</h1>
                            <p className="text-xl text-blue-400 font-medium tracking-wide">{bookAuthor}</p>
                          </div>
                          <div className="text-lg opacity-80 leading-relaxed text-justify italic"><p>Приятного чтения.</p></div>
                        </div>
                        {bookCover && (
                          <div className="shrink-0 mx-auto lg:mx-0">
                            <img src={bookCover} alt="Cover" className="w-56 sm:w-72 h-auto rounded-xl shadow-2xl border border-white/10" loading="lazy" />
                          </div>
                        )}
                      </div>
                    )}

                    {item.type === 'title' && (
                      <h1
                        className="font-bold mb-8 mt-12 leading-tight border-l-4 border-blue-500/30 pl-6 cursor-text"
                        style={{
                          fontSize: `${settings.fontSize + 12}px`,
                          fontWeight: (settings.fontWeight || 400) + 200 > 900 ? 900 : (settings.fontWeight || 400) + 200,
                          color: settings.theme === "sepia" ? "#3d3226" : settings.theme === "night-plus" ? "#D0D0D0" : "#ffffff",
                          fontFamily: settings.fontFamily === "serif" ? "Merriweather, serif" : "Inter, sans-serif"
                        }}
                      >{item.content}</h1>
                    )}

                    {item.type === 'paragraph' && (
                      <div style={{
                        ...getAdaptiveStyles(settings.fontSize, settings.lineHeight),
                        fontSize: `${settings.fontSize}px`,
                        margin: "0 auto",
                        fontFamily: settings.fontFamily === "serif" ? "Merriweather, serif" : "Inter, sans-serif",
                        fontWeight: settings.fontWeight
                      }}>
                        <MemoizedParagraph
                          text={item.content}
                          searchQuery={searchQuery}
                          multiHighlights={queryParts}
                          theme={settings.theme}
                          isActive={isPlaying && activeChapterIndex === item.chapterIndex &&
                            (currentCharIndex + speechStartOffsetRef.current) >= item.offsetInChapter &&
                            (currentCharIndex + speechStartOffsetRef.current) < item.offsetInChapter + item.content.length}
                          charIndex={activeChapterIndex === item.chapterIndex ? (currentCharIndex + speechStartOffsetRef.current) - item.offsetInChapter : -1}
                          tempoMode={tempoMode}
                          onSpeak={() => handleDoubleClickParagraph(item.offsetInChapter)}
                          paragraphOffset={item.offsetInChapter}
                          isChapterStart={item.type === 'paragraph' && virtualBlocks[virtualBlocks.indexOf(item) - 1]?.type === 'title'}
                        />
                      </div>
                    )}
                  </div>
                ))}
              </div>
            ) : (
              <div
                key={`page-${currentChapterIndex}-${currentPage}`}
                className={`
                  ${settings.pageTurnAnimation && flipDirection === 'next' ? 'animate-page-flip-next' : ''}
                  ${settings.pageTurnAnimation && flipDirection === 'prev' ? 'animate-page-flip-prev' : ''}
                  ${!settings.pageTurnAnimation ? 'animate-page-turn' : ''}
                `}
                onAnimationEnd={() => setFlipDirection(null)}
                style={{
                  fontSize: `${settings.fontSize}px`,
                  lineHeight: settings.lineHeight,
                  fontWeight: settings.fontWeight,
                  fontFamily: settings.fontFamily === "serif" ? "Merriweather, serif" : settings.fontFamily === "sans-serif" ? "Inter, sans-serif" : settings.fontFamily,
                  perspective: '2000px',
                }}
              >
                {currentPage === 0 && currentChapterIndex !== 0 && (
                  <h1 className="font-bold mb-12 leading-tight" style={{
                    fontSize: `${settings.fontSize + 12}px`,
                    fontWeight: (settings.fontWeight || 400) + 200 > 900 ? 900 : (settings.fontWeight || 400) + 200,
                    color: settings.theme === "sepia" ? "#3d3226" : "#ffffff",
                  }}>{currentChapter?.title}</h1>
                )}
                {currentChapterIndex === 0 && currentPage === 0 ? (
                  <div className="flex flex-col lg:flex-row gap-8 items-start mb-8 min-h-[30vh]">
                    <div className="flex-1 space-y-4">
                      <h1 className="text-3xl font-black text-white">{bookTitle}</h1>
                      <p className="text-lg text-blue-400">{bookAuthor}</p>
                      <div className="text-base opacity-70 italic leading-relaxed max-w-2xl">
                        {currentChapter?.content.split("\n").filter(p => p.trim() && !p.trim().startsWith("IMG:") && p.trim().length > 10).slice(0, 2).join("\n\n")}
                      </div>
                    </div>
                    {bookCover && (
                      <div className="shrink-0">
                        <img src={bookCover} className="w-48 sm:w-64 h-auto rounded-xl shadow-2xl border border-white/10" alt="Cover" />
                      </div>
                    )}
                  </div>
                ) : null}
                <article className="cursor-default selection:bg-blue-500/20 reading-article" lang={settings.language || "ru"} style={{
                  columnCount: settings.twoColumns ? 2 : 1,
                  columnGap: "6rem",
                  columnRule: settings.twoColumns ? "1px solid rgba(255,255,255,0.06)" : "none",
                  textAlign: "justify", textJustify: "inter-word", hyphens: "auto", WebkitHyphens: "auto",
                }}>
                  <div className="space-y-6">
                    {(() => {
                      const paragraphs = currentPageContent.split("\n\n")
                      let offset = 0
                      return paragraphs.map((paragraph: string, i: number) => {
                        const isImage = paragraph.startsWith("IMG:") || paragraph.includes("<img")
                        const pChapterOffset = currentChapter?.content.indexOf(paragraph, offset) ?? offset
                        const pStart = pChapterOffset
                        const pEnd = pChapterOffset + paragraph.length
                        offset = pChapterOffset + paragraph.length
                        const isActive = isPlaying && (currentCharIndex + speechStartOffsetRef.current) >= pStart && (currentCharIndex + speechStartOffsetRef.current) < pEnd
                        if (currentChapterIndex === 0 && currentPage === 0 && isImage) return null
                        return paragraph.trim() && (
                          <MemoizedParagraph
                            key={i}
                            text={paragraph}
                            searchQuery={searchQuery}
                            multiHighlights={queryParts}
                            theme={settings.theme}
                            isActive={isActive}
                            charIndex={isActive ? (currentCharIndex + speechStartOffsetRef.current) - pStart : -1}
                            tempoMode={tempoMode}
                            onSpeak={() => handleDoubleClickParagraph(pStart)}
                            paragraphOffset={pStart}
                            isChapterStart={i === 0 && currentPage === 0}
                          />
                        )
                      })
                    })()}
                  </div>
                </article>
              </div>
            )}
          </div>
        </div>

        <FeatureLockedModal isOpen={isFeatureLocked} onClose={() => setIsFeatureLocked(false)} />
        {bookCover && currentChapterIndex === 0 && currentPage === 0 && (
          <div className="hidden lg:flex w-[30%] h-full items-center justify-center p-8 bg-black/5 border-l border-white/5 shrink-0">
            <img src={bookCover} alt="Cover" className="max-h-[85vh] w-auto shadow-3xl rounded-sm" />
          </div>
        )}
      </div>

      <div className="h-0.5 w-full bg-white/5 relative shrink-0">
        <div className="h-full bg-blue-500/60 transition-all duration-700" style={{ width: `${overallProgress}%` }} />
      </div>

      <FloatingQueryBar queryParts={queryParts} setQueryParts={setQueryParts} />
      <SelectionTooltip
        selectionBox={selectionBox}
        onPlaySelection={handlePlaySelection}
        onDoubleClickParagraph={handleDoubleClickParagraph}
        onWikiLookup={handleWikiLookup}
        onAddNote={handleAddNote}
        onCopyQuote={() => {
          navigator.clipboard.writeText(selectedText)
          const btn = document.getElementById('copy-quote-btn')
          if (btn) {
            const originalContent = btn.innerHTML
            btn.innerHTML = '<span class="flex items-center gap-1 text-emerald-400 animate-in fade-in zoom-in-95"><svg class="w-3.5 h-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"></polyline></svg> Ок</span>'
            setTimeout(() => {
              btn.innerHTML = originalContent
              setSelectedText("")
              setSelectionBox(null)
            }, 1000)
          }
        }}
        quoteLabel={t.quote}
      />
      <WikiModal
        wikiData={wikiData}
        isWikiLoading={isWikiLoading}
        onClose={() => setWikiData(null)}
        onSaveWord={handleSaveWord}
      />
      <RecapModal isOpen={showRecapModal} onClose={() => setShowRecapModal(false)} isGenerating={isGeneratingRecap} text={recapText} />
      <NoteModal isOpen={isAddingNote} onClose={() => setIsAddingNote(false)} onSave={saveNote} selectedText={selectedText} noteDescription={noteDescription} setNoteDescription={setNoteDescription} />
      <ExitWarningModal isOpen={showExitWarning} onClose={() => onClose?.()} onStay={() => setShowExitWarning(false)} dailyGoalMinutes={settings.dailyGoalMinutes} sessionSeconds={sessionSeconds} />
      <NotesPanel show={showNotesPanel} onClose={() => setShowNotesPanel(false)} notes={notes} bookmarks={bookmarks} onDeleteNote={deleteNote} onNavigate={(ch, pg) => { onChapterChange(ch); onPageChange(pg); }} language={settings.language} />
    </div>
  )
}
