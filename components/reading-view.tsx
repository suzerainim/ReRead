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
import { useInertialScroll } from "@/hooks/use-inertial-scroll"
import { useSwipeGesture } from "@/hooks/use-swipe-gesture"


const IMG_REGEX = /((?:IMG:)?data:image\/[^;]+;base64,[A-Za-z0-9+/=\s\n\r]+)/gi;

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
  onShowPricing?: () => void
  sessionSeconds: number
  totalSeconds: number
  bookId?: string
}

// Adaptive Styles Helper for Night+ XL
const getAdaptiveStyles = (fontSize: number, lineHeight: number, twoColumns?: boolean) => {
  let finalLineHeight = lineHeight
  let maxWidth = twoColumns ? "none" : "65ch"

  if (fontSize > 24 && !twoColumns) {
    finalLineHeight = Math.max(lineHeight, 1.7)
    maxWidth = "55ch"
  }
  if (fontSize > 30 && !twoColumns) {
    finalLineHeight = Math.max(lineHeight, 1.8)
    maxWidth = "45ch"
  }

  return { lineHeight: finalLineHeight, maxWidth }
}

/**
 * Prepares text for TTS
 */
export function prepareTextForSpeech(text: string) {
  if (!text) return "";

  // Fast removal of images and base64 to avoid regex CPU spikes
  return text
    .replace(/data:image\/[^;]+;base64,[A-Za-z0-9+/=\s\n\r]+/g, " ") // Remove large base64
    .replace(/IMG:[^\s]+/g, " ") // Remove custom IMG tags
    .replace(/<img[^>]*>/g, " ") // Remove HTML img tags
    .replace(/&nbsp;/g, " ")
    .replace(/\r?\n/g, " ")
    .substring(0, 10000); // Limit chunks to keep CPU happy
}

import { TableOfContents } from "./reading/table-of-contents"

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
  onShowPricing,
  sessionSeconds,
  totalSeconds,
  bookId,
}: ReadingViewProps) {
  const [showToc, setShowToc] = useState(false)
  const [showExitWarning, setShowExitWarning] = useState(false)
  const t = translations[settings.language || "ru"].reader
  const {
    isPlaying,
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

  const [notes, setNotes] = useState<Note[]>([])
  const [bookmarks, setBookmarks] = useState<BookmarkType[]>([])
  const [processingTime, setProcessingTime] = useState<number | null>(null)
  const speechStartOffsetRef = useRef(0)
  const [isAddingNote, setIsAddingNote] = useState(false)
  const [noteDescription, setNoteDescription] = useState("")
  const [showNotesPanel, setShowNotesPanel] = useState(false)
  const [recapText, setRecapText] = useState<string | null>(null)
  const [isGeneratingRecap, setIsGeneratingRecap] = useState(false)
  const [showRecapModal, setShowRecapModal] = useState(false)
  const [savedWords, setSavedWords] = useState<any[]>([])
  const isSyncingScroll = useRef(false)
  const isJumpingRef = useRef(false)
  const intervalRef = useRef<NodeJS.Timeout | null>(null)
  const controlsTimeoutRef = useRef<NodeJS.Timeout | null>(null)
  const isAutoReadingRef = useRef(false)
  const scrollAreaRef = useRef<HTMLDivElement>(null)

  // FBReader-style navigation
  const { isDragging, velocity } = useInertialScroll(scrollAreaRef, !settings.scrollMode)
  const { swipeOffset, isAnimating } = useSwipeGesture(
    scrollAreaRef,
    () => {
      // Swipe left - next chapter
      if (currentChapterIndex < chapters.length - 1) {
        onChapterChange(currentChapterIndex + 1)
      }
    },
    () => {
      // Swipe right - previous chapter
      if (currentChapterIndex > 0) {
        onChapterChange(currentChapterIndex - 1)
      }
    },
    100 // threshold
  )

  // --- Virtualization ---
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
  const pendingHeightsRef = useRef<Record<string, number>>({})
  const heightUpdateTimeoutRef = useRef<NodeJS.Timeout | null>(null)
  const workerRef = useRef<Worker | null>(null)

  useEffect(() => {
    if (!scrollAreaRef.current) return
    setViewportHeight(scrollAreaRef.current.clientHeight)
    const observer = new ResizeObserver((entries) => {
      for (let entry of entries) {
        const h = entry.target.clientHeight
        if (h > 0) setViewportHeight(h)
      }
    })
    observer.observe(scrollAreaRef.current)
    return () => observer.disconnect()
  }, [])

  useEffect(() => {
    if (!chapters.length) return
    if (workerRef.current) workerRef.current.terminate()

    const startTime = performance.now()
    setProcessingTime(0)

    console.time("ReadingView:ProcessingContent")
    try {
      const worker = new Worker(new URL('./workers/reader-processor.worker.ts', import.meta.url))
      workerRef.current = worker
      worker.onmessage = (e) => {
        if (e.data.status === 'success') {
          const duration = Math.round(performance.now() - startTime)
          setProcessingTime(duration)
          console.timeEnd("ReadingView:ProcessingContent")
          setVirtualBlocks(e.data.blocks)
          setTimeout(() => setProcessingTime(null), 3000)
        }
      }
      worker.onerror = (err) => {
        console.error("Reader Worker Error:", err)
        console.timeEnd("ReadingView:ProcessingContent")
      }
      worker.postMessage({ chapters, bookTitle, fontSize: settings.fontSize, lineHeight: settings.lineHeight, fontFamily: settings.fontFamily })
    } catch (err) {
      console.warn("Falling back to main thread processing!", err)
      const blocks: VirtualBlock[] = []
      chapters.forEach((chapter, chIdx) => {
        if (chIdx === 0 && bookTitle) blocks.push({ id: 'book-cover', chapterIndex: 0, content: bookTitle, type: 'cover', offsetInChapter: 0, estimatedHeight: 600 })
        else blocks.push({ id: `ch-${chIdx}-title`, chapterIndex: chIdx, content: chapter.title, type: 'title', offsetInChapter: 0, estimatedHeight: 120 })
        const paragraphs = chapter.content.split("\n")
        let curPos = 0
        paragraphs.forEach((text, pIdx) => {
          const t = text.trim()
          if (!t) return
          const off = chapter.content.indexOf(t, curPos)
          const finalOff = off !== -1 ? off : curPos
          curPos = finalOff + t.length

          // STRICT image detection: only actual markers, not text mentioning images
          const isImgMarker = /^\[\[IMAGE:[^\]]+\]\]$/.test(t)
          const isOldImgFormat = t.startsWith("IMG:data:image") && t.length > 1000
          const isImg = isImgMarker || isOldImgFormat

          // Reduced height to prevent explosion (was 800, now 500)
          blocks.push({
            id: `ch-${chIdx}-p-${pIdx}`,
            chapterIndex: chIdx,
            content: t,
            type: 'paragraph',
            offsetInChapter: finalOff,
            estimatedHeight: isImg ? 500 : 150
          })
        })
      })

      // Diagnostic logging
      const imgBlocks = blocks.filter(b => b.estimatedHeight > 200).length
      console.log(`[VirtualBlocks] Total: ${blocks.length}, Images: ${imgBlocks}, Chapters: ${chapters.length}`)

      setVirtualBlocks(blocks)
      console.timeEnd("ReadingView:ProcessingContent")
    }
    return () => workerRef.current?.terminate()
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

  const { virtualItems, totalHeight, activeChapterIndex, activeParagraphId } = useMemo(() => {
    const total = blockOffsets[virtualBlocks.length] || 0
    let activeCh = currentChapterIndex
    let activePId: string | null = null
    const globalOffset = isPlaying ? currentCharIndex + speechStartOffsetRef.current : -1

    const BUFFER = settings.twoColumns ? 4000 : 2000
    const visibleStart = Math.max(0, scrollTop - BUFFER)
    const visibleEnd = Math.min(total, scrollTop + (settings.twoColumns ? viewportHeight * 2 : viewportHeight) + BUFFER)

    let startIndex = 0
    if (virtualBlocks.length > 0) {
      let low = 0, high = virtualBlocks.length - 1
      while (low <= high) {
        const mid = (low + high) >> 1
        if (blockOffsets[mid] <= visibleStart) { startIndex = mid; low = mid + 1; }
        else high = mid - 1
      }
    }

    const items = []
    for (let i = startIndex; i < virtualBlocks.length; i++) {
      const start = blockOffsets[i], height = blockOffsets[i + 1] - start
      if (start > visibleEnd) break
      const block = virtualBlocks[i]
      const isChapterStart = block.type === 'paragraph' && (i > 0 && virtualBlocks[i - 1].type === 'title')
      items.push({ ...block, start, height, isChapterStart })
      if (start <= scrollTop + 150 && start + height > scrollTop + 150) activeCh = block.chapterIndex
      if (isPlaying && block.type === 'paragraph' && globalOffset >= block.offsetInChapter && globalOffset < block.offsetInChapter + block.content.length) activePId = block.id
    }
    return { virtualItems: items, totalHeight: total, activeChapterIndex: activeCh, activeParagraphId: activePId }
  }, [virtualBlocks, blockOffsets, scrollTop, viewportHeight, currentChapterIndex, blockHeights, isPlaying, currentCharIndex])

  const currentChapterBlocks = useMemo(() => virtualBlocks.filter(b => b.chapterIndex === currentChapterIndex), [virtualBlocks, currentChapterIndex])

  const [hasInitialSynced, setHasInitialSynced] = useState(false)
  const prevCurrentChapterIndex = useRef(currentChapterIndex)

  // 1. Forward Sync
  useEffect(() => {
    if (!virtualBlocks.length || !scrollAreaRef.current || !blockOffsets.length || !viewportHeight) return
    if (!hasInitialSynced) {
      const first = virtualBlocks.findIndex(b => b.chapterIndex === currentChapterIndex)
      if (first !== -1) {
        const targetScroll = blockOffsets[first] + (currentPage * viewportHeight)
        isSyncingScroll.current = true
        scrollAreaRef.current.scrollTop = targetScroll
        setScrollTop(targetScroll)
        setTimeout(() => { isSyncingScroll.current = false; setHasInitialSynced(true); }, 150)
      }
      return
    }
    if (prevCurrentChapterIndex.current !== currentChapterIndex) {
      prevCurrentChapterIndex.current = currentChapterIndex
      if (activeChapterIndex !== currentChapterIndex) {
        const first = virtualBlocks.findIndex(b => b.chapterIndex === currentChapterIndex)
        if (first !== -1) {
          const target = blockOffsets[first]
          isSyncingScroll.current = true
          scrollAreaRef.current.scrollTop = target
          setScrollTop(target)
          setTimeout(() => { isSyncingScroll.current = false }, 150)
        }
      }
    }
  }, [virtualBlocks, blockOffsets, currentChapterIndex, currentPage, viewportHeight, hasInitialSynced, activeChapterIndex])

  // 2. Reverse Sync
  useEffect(() => {
    if (!isSyncingScroll.current && activeChapterIndex !== currentChapterIndex) onChapterChange(activeChapterIndex)
  }, [activeChapterIndex, currentChapterIndex, onChapterChange])

  const measureBlock = useCallback((id: string, node: HTMLDivElement | null) => {
    if (node) {
      // Use requestIdleCallback or just requestAnimationFrame for non-critical updates
      requestAnimationFrame(() => {
        const h = Math.round(node.getBoundingClientRect().height)
        if (h <= 0) return

        // Only update if height changed significantly to avoid re-render loops
        if (Math.abs((rowCache.current[id] || 0) - h) > 2) {
          rowCache.current[id] = h
          pendingHeightsRef.current[id] = h

          if (heightUpdateTimeoutRef.current) clearTimeout(heightUpdateTimeoutRef.current)
          heightUpdateTimeoutRef.current = setTimeout(() => {
            // Batch all measured heights at once
            setBlockHeights(prev => {
              const n = { ...prev, ...pendingHeightsRef.current };
              pendingHeightsRef.current = {};
              return n;
            })
            heightUpdateTimeoutRef.current = null
          }, 300) // Increased batching time for better performance
        }
      })
    }
  }, [])

  useEffect(() => {
    if (bookTitle) {
      setNotes(JSON.parse(localStorage.getItem(`notes-${bookTitle}`) || "[]"))
      setBookmarks(JSON.parse(localStorage.getItem(`bookmarks-${bookTitle}`) || "[]"))
    }
  }, [bookTitle])

  useEffect(() => { if (bookTitle) localStorage.setItem(`notes-${bookTitle}`, JSON.stringify(notes)) }, [notes, bookTitle])
  useEffect(() => { if (bookTitle) localStorage.setItem(`bookmarks-${bookTitle}`, JSON.stringify(bookmarks)) }, [bookmarks, bookTitle])

  const toggleBookmark = useCallback(() => {
    const exists = bookmarks.some(b => b.chapterIndex === currentChapterIndex && b.pageIndex === currentPage)
    if (exists) setBookmarks(prev => prev.filter(b => !(b.chapterIndex === currentChapterIndex && b.pageIndex === currentPage)))
    else setBookmarks(prev => [...prev, { chapterIndex: currentChapterIndex, pageIndex: currentPage }])
  }, [bookmarks, currentChapterIndex, currentPage])

  const isCurrentPageBookmarked = bookmarks.some(b => b.chapterIndex === currentChapterIndex && b.pageIndex === currentPage)

  const handleAddNote = () => { if (selectedText) setIsAddingNote(true); setNoteDescription(""); }
  const saveNote = () => {
    if (!noteDescription.trim()) return
    setNotes(prev => [...prev, { id: Math.random().toString(36).substr(2, 9), chapterIndex: currentChapterIndex, pageIndex: currentPage, text: selectedText, description: noteDescription, createdAt: Date.now() }])
    setIsAddingNote(false); setSelectedText(""); setSelectionBox(null);
  }

  const handleSaveWord = useCallback((word: string, definition: string) => {
    const history = JSON.parse(localStorage.getItem("saved_words") || "[]")
    history.push({ id: Math.random().toString(36).substr(2, 9), word, definition, bookId, bookTitle, timestamp: Date.now() })
    localStorage.setItem("saved_words", JSON.stringify(history))
    alert("Слово сохранено!")
  }, [bookId, bookTitle])

  const handleGenerateRecap = async () => {
    setIsGeneratingRecap(true); setShowRecapModal(true)
    try {
      const res = await fetch("/api/recap", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ content: chapters[currentChapterIndex]?.content?.slice(0, 8000), aiSettings: settings }) })
      const data = await res.json()
      setRecapText(data.summary)
    } catch { setRecapText("Ошибка") } finally { setIsGeneratingRecap(false) }
  }

  const getScrollReadingSource = useCallback(() => {
    if (!chapters[currentChapterIndex] || !settings.scrollMode) return { text: "", offset: 0 }
    let y = 0, off = 0
    for (const b of virtualBlocks) {
      const h = blockHeights[b.id] || b.estimatedHeight
      if (y + h > scrollTop + 50) { if (b.chapterIndex === currentChapterIndex) { off = b.offsetInChapter; break; } }
      y += h
    }
    return { text: chapters[currentChapterIndex].content.slice(off, off + 5000), offset: off }
  }, [currentChapterIndex, virtualBlocks, blockHeights, scrollTop, settings.scrollMode, chapters])

  const { viewCurrentPage, viewTotalPages } = useMemo(() => {
    const vh = viewportHeight || 800
    const effectiveVh = settings.twoColumns ? vh * 2 : vh
    const total = Math.ceil(totalHeight / effectiveVh) || 1
    return { viewCurrentPage: Math.min(Math.floor((scrollTop + effectiveVh * 0.3) / effectiveVh) + 1, total), viewTotalPages: total }
  }, [totalHeight, viewportHeight, scrollTop, settings.twoColumns])

  const overallProgress = (scrollTop / (totalHeight - viewportHeight || 1)) * 100

  useEffect(() => {
    const timer = setTimeout(() => onPageChange(viewCurrentPage), 500)
    return () => clearTimeout(timer)
  }, [viewCurrentPage, onPageChange])

  useEffect(() => {
    if (isPaused) return
    intervalRef.current = setInterval(() => onTimerTrigger(chapters[currentChapterIndex]?.content?.slice(0, 5000)), intervalMinutes * 60 * 1000)
    return () => clearInterval(intervalRef.current!)
  }, [isPaused, intervalMinutes, onTimerTrigger, currentChapterIndex, chapters])

  const handleMouseMove = () => {
    setShowControls(true)
    if (controlsTimeoutRef.current) clearTimeout(controlsTimeoutRef.current)
    controlsTimeoutRef.current = setTimeout(() => setShowControls(false), 3000)
  }

  const handleDiscreteNavigation = useCallback((dir: 'next' | 'prev') => {
    if (showSearch || isAddingNote || showRecapModal || isFeatureLocked || !scrollAreaRef.current) return
    const c = scrollAreaRef.current
    const amt = settings.scrollMode ? c.clientHeight * 0.9 : c.clientHeight

    if (dir === 'next') {
      if (viewCurrentPage >= viewTotalPages) {
        if (currentChapterIndex < chapters.length - 1) onChapterChange(currentChapterIndex + 1)
      } else {
        const nextScroll = scrollTop + amt
        if (settings.scrollMode) {
          c.scrollBy({ top: amt, behavior: 'smooth' })
        } else {
          isSyncingScroll.current = true
          setScrollTop(nextScroll)
          c.scrollTo({ top: nextScroll, behavior: 'instant' })
          setTimeout(() => { isSyncingScroll.current = false }, 50)
        }
      }
    } else {
      if (viewCurrentPage <= 1) {
        if (currentChapterIndex > 0) onChapterChange(currentChapterIndex - 1)
      } else {
        const nextScroll = Math.max(0, scrollTop - amt)
        if (settings.scrollMode) {
          c.scrollBy({ top: -amt, behavior: 'smooth' })
        } else {
          isSyncingScroll.current = true
          setScrollTop(nextScroll)
          c.scrollTo({ top: nextScroll, behavior: 'instant' })
          setTimeout(() => { isSyncingScroll.current = false }, 50)
        }
      }
    }
  }, [currentChapterIndex, chapters, onChapterChange, showSearch, isAddingNote, showRecapModal, isFeatureLocked, settings.scrollMode, viewCurrentPage, viewTotalPages, scrollTop])

  const handleSafeClose = () => {
    if (sessionSeconds < settings.dailyGoalMinutes * 60 && sessionSeconds > 60) setShowExitWarning(true)
    else onClose?.()
  }

  const handleDoubleClickParagraph = useCallback((off: number) => {
    if (!chapters[currentChapterIndex]) return
    stop(); isAutoReadingRef.current = true; speechStartOffsetRef.current = off
    play(prepareTextForSpeech(chapters[currentChapterIndex].content.slice(off, off + 5000)), voiceId, () => {
      if (currentChapterIndex < chapters.length - 1) onChapterChange(currentChapterIndex + 1)
      else isAutoReadingRef.current = false
    })
  }, [chapters, stop, play, voiceId, currentChapterIndex, onChapterChange])

  useEffect(() => {
    const handleKey = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return
      const k = e.key.toLowerCase()
      if (k === "arrowright") handleDiscreteNavigation('next')
      else if (k === "arrowleft") handleDiscreteNavigation('prev')
      else if (k === "f" || (e.ctrlKey && k === "f")) { e.preventDefault(); setShowSearch(true); }
      else if (k === "escape") { setShowSearch(false); setShowNotesPanel(false); }
    }
    window.addEventListener("keydown", handleKey)
    return () => window.removeEventListener("keydown", handleKey)
  }, [handleDiscreteNavigation])

  useEffect(() => {
    const c = scrollAreaRef.current
    const onClick = (e: MouseEvent) => { if (!(e.target as HTMLElement).closest('.nav-zone, button, input, .selection-box-trigger')) setShowControls(p => !p) }
    c?.addEventListener("click", onClick)
    return () => c?.removeEventListener("click", onClick)
  }, [])

  useEffect(() => {
    let tid: any
    const onSel = () => {
      clearTimeout(tid)
      tid = setTimeout(() => {
        const sel = window.getSelection(), txt = sel?.toString().trim()
        if (txt && txt.length > 0 && txt.split(/\s+/).length <= 20) {
          const range = sel?.getRangeAt(0), rect = range?.getBoundingClientRect()
          if (rect && rect.width > 0) {
            const container = range?.startContainer?.parentElement?.closest('.paragraph-wrapper')
            const off = container?.getAttribute('data-offset')
            setSelectedText(txt)
            setSelectionBox({ top: rect.top - 70, left: rect.left + rect.width / 2, paragraphOffset: off ? parseInt(off) : undefined })
          }
        }
      }, 100)
    }
    const onClk = (e: any) => { if (!e.target.closest('.selection-box-trigger') && !window.getSelection()?.toString().trim()) { setSelectedText(""); setSelectionBox(null); } }
    document.addEventListener("selectionchange", onSel)
    document.addEventListener("mousedown", onClk)
    return () => { document.removeEventListener("selectionchange", onSel); document.removeEventListener("mousedown", onClk); }
  }, [])

  useEffect(() => {
    const timer = setTimeout(() => {
      if (!searchQuery.trim() || !virtualBlocks.length) { setSearchResults([]); setCurrentSearchResultIndex(-1); return; }
      const res: any[] = [], q = searchQuery.toLowerCase()
      virtualBlocks.forEach(b => { if (b.type === 'paragraph' && b.content.toLowerCase().includes(q)) res.push({ chapterIndex: b.chapterIndex, text: b.content }) })
      setSearchResults(res); if (res.length > 0) setCurrentSearchResultIndex(0)
    }, 400)
    return () => clearTimeout(timer)
  }, [searchQuery, virtualBlocks])

  const goToNextSearchResult = useCallback(() => {
    if (searchResults.length === 0) return
    const nextIdx = (currentSearchResultIndex + 1) % searchResults.length
    setCurrentSearchResultIndex(nextIdx)
    onChapterChange(searchResults[nextIdx].chapterIndex)
  }, [searchResults, currentSearchResultIndex, onChapterChange])

  const goToPrevSearchResult = useCallback(() => {
    if (searchResults.length === 0) return
    const prevIdx = (currentSearchResultIndex - 1 + searchResults.length) % searchResults.length
    setCurrentSearchResultIndex(prevIdx)
    onChapterChange(searchResults[prevIdx].chapterIndex)
  }, [searchResults, currentSearchResultIndex, onChapterChange])

  const handleWikiLookup = async () => {
    if (!selectedText) return
    setSelectionBox(null); setIsWikiLoading(true)
    try {
      const res = await fetch(`/api/wiki-lookup?term=${encodeURIComponent(selectedText)}&lang=${settings.language}`)
      const data = await res.json()
      if (!data.error) setWikiData(data)
    } finally { setIsWikiLoading(false); setSelectedText("") }
  }

  const handlePlaySelection = useCallback(() => {
    if (!selectedText) return
    stop(); play(prepareTextForSpeech(selectedText), voiceId)
    setSelectionBox(null); setSelectedText("")
  }, [selectedText, stop, play, voiceId])

  const getThemeStyles = () => {
    if (settings.theme === "sepia") return { backgroundColor: "#f4ecd8", color: "#5c4b37" }
    if (settings.theme === "dark") return { backgroundColor: "#111111", color: "#d1d1d1" }
    if (settings.theme === "night-plus") return { backgroundColor: "#020202", color: "#D0D0D0" }
    return { backgroundColor: "#ffffff", color: "#000000" }
  }

  const currentChapter = chapters[currentChapterIndex]

  return (
    <div className="flex flex-col h-full overflow-hidden" style={getThemeStyles()} onMouseMove={handleMouseMove}>
      {settings.showPerformance && <PerformanceWidget />}
      <ReadingHeader
        t={t}
        showControls={showControls}
        showSearch={showSearch} setShowSearch={setShowSearch}
        searchInputRef={searchInputRef} searchQuery={searchQuery} setSearchQuery={setSearchQuery}
        searchResults={searchResults} currentSearchResultIndex={currentSearchResultIndex}
        goToPrevSearchResult={goToPrevSearchResult} goToNextSearchResult={goToNextSearchResult}
        handleSafeClose={handleSafeClose} onToggleToc={() => setShowToc(true)}
        currentChapterIndex={currentChapterIndex} chapters={chapters}
        showNotesPanel={showNotesPanel} setShowNotesPanel={setShowNotesPanel}
        onShowPricing={onShowPricing} handleGenerateRecap={handleGenerateRecap}
        canDownload={canDownload} downloadAudio={downloadAudio}
        showSpeedPicker={showSpeedPicker} setShowSpeedPicker={setShowSpeedPicker}
        playbackRate={playbackRate} setPlaybackRate={setPlaybackRate}
        tempoMode={tempoMode} setTempoMode={v => setTempoMode(v as any)}
        onToggleSettings={onToggleSettings || (() => { })}
        sessionSeconds={sessionSeconds} dailyGoalMinutes={settings.dailyGoalMinutes}
        isPlaying={isPlaying} availableVoices={availableVoices} voiceId={voiceId} setVoiceId={setVoiceId}
        showVoicePicker={showVoicePicker} setShowVoicePicker={setShowVoicePicker}
        onVoiceChange={id => { setVoiceId(id); if (isPlaying) play(prepareTextForSpeech(getScrollReadingSource().text || ""), id, undefined, true); }}
      />

      <div className="sticky top-0 z-40 w-full h-7 bg-black/60 backdrop-blur-md border-b border-white/5 flex items-center justify-between px-10 text-[9px] uppercase tracking-widest text-white/20 font-medium select-none pointer-events-none">
        <div className="truncate max-w-[60%]">{currentChapter?.title || "Reading"}</div>
        <div className="flex items-center gap-4">
          <span className="hidden sm:inline opacity-50">{bookTitle}</span>
          <span className="text-white/50 bg-white/5 px-2 py-0.5 rounded-sm">Экран {viewCurrentPage} из {viewTotalPages}</span>
        </div>
      </div>

      <div className="flex-1 flex flex-col min-h-0 relative overflow-hidden">
        {/* Nav Bars (FBReader Style) - Always Visible */}
        <div
          className="absolute left-0 top-0 bottom-0 w-12 sm:w-16 z-30 cursor-pointer group flex items-center justify-center"
          onClick={e => { e.stopPropagation(); handleDiscreteNavigation('prev'); }}
          title={t.prevPage}
        >
          <div className="h-1/2 w-4 sm:w-6 bg-black/20 backdrop-blur-md rounded-r-2xl border border-white/5 flex items-center justify-center opacity-60 hover:opacity-100 transition-all duration-300">
            <ChevronLeft className="w-5 h-5 text-white/60 group-hover:text-white" />
          </div>
        </div>

        <div
          className="absolute right-0 top-0 bottom-0 w-12 sm:w-16 z-30 cursor-pointer group flex items-center justify-center"
          onClick={e => { e.stopPropagation(); handleDiscreteNavigation('next'); }}
          title={t.nextPage}
        >
          <div className="h-1/2 w-4 sm:w-6 bg-black/20 backdrop-blur-md rounded-l-2xl border border-white/5 flex items-center justify-center opacity-60 hover:opacity-100 transition-all duration-300">
            <ChevronRight className="w-5 h-5 text-white/60 group-hover:text-white" />
          </div>
        </div>

        {/* On-screen Debug Info (Temporary for debugging) */}
        {processingTime !== null && (
          <div className="fixed bottom-20 left-1/2 -translate-x-1/2 z-100 px-4 py-2 bg-blue-600/90 text-white text-xs font-mono rounded-full backdrop-blur-md shadow-lg animate-bounce">
            ⚙️ Обработка контента: {processingTime}ms
          </div>
        )}

        <button onClick={toggleBookmark} className={`absolute top-0 right-4 z-60 transition-all duration-700 ${isCurrentPageBookmarked ? 'h-24' : 'h-0'}`}>
          <div className="w-6 h-full bg-red-600 flex flex-col items-center pt-2 shadow-[0_5px_15px_rgba(220,38,38,0.4)]">
            <Bookmark className="w-3 h-3 text-white fill-current" />
            <div className="absolute -bottom-3 left-0 w-full h-3 bg-red-600" style={{ clipPath: "polygon(0 0, 100% 0, 50% 100%)" }} />
          </div>
        </button>

        <style jsx global>{`
          @keyframes pageTurnEffect {
            0% { opacity: 0; transform: translateX(30px) scale(0.98); filter: blur(8px); }
            100% { opacity: 1; transform: translateX(0) scale(1); filter: blur(0); }
          }
          .animate-fbreader-turn {
            animation: pageTurnEffect 0.6s cubic-bezier(0.16, 1, 0.3, 1) forwards;
          }
          .fb-divider {
            position: absolute;
            left: 50%;
            top: 10%;
            bottom: 10%;
            width: 1px;
            background: linear-gradient(to bottom, transparent, rgba(255,255,255,0.05), transparent);
            z-index: 5;
            pointer-events: none;
          }
        `}</style>

        <div
          ref={scrollAreaRef}
          className={`flex-1 ${settings.scrollMode ? "overflow-y-auto" : "overflow-y-hidden"} px-4 sm:px-12 py-8 custom-scrollbar relative bg-transparent scroll-smooth`}
          onScroll={e => { if (settings.scrollMode && !isSyncingScroll.current) setScrollTop(e.currentTarget.scrollTop) }}
        >
          <div
            key={settings.scrollMode ? 'scroll' : `chapter-${currentChapterIndex}`}
            className={`w-full ${settings.twoColumns ? "max-w-full h-full" : "max-w-3xl min-h-full"} mx-auto flex flex-col ${!settings.scrollMode && settings.pageTurnAnimation ? "animate-fbreader-turn" : ""}`}
            style={{ height: totalHeight, position: 'relative' }}
          >
            {settings.twoColumns ? (
              <div className="relative w-full min-h-full">
                <div className="fb-divider" aria-hidden="true" />
                <div style={{ columnCount: 2, columnGap: "4rem", columnFill: "balance", minHeight: "100%" }} className="w-full">
                  {virtualItems.map((item, idx) => (
                    <div key={item.id} className={`break-inside-avoid mb-6 ${!settings.scrollMode ? "animate-in fade-in duration-700" : ""}`}>
                      {item.type === 'title' && <h1 className="text-2xl font-black mb-8 tracking-tight text-blue-500 text-center">{item.content}</h1>}
                      {item.type === 'paragraph' && (
                        <div style={{ fontSize: settings.fontSize, lineHeight: settings.lineHeight, fontFamily: settings.fontFamily }} className="text-justify hyphen-auto">
                          <MemoizedParagraph
                            text={item.content} searchQuery={searchQuery} multiHighlights={queryParts} theme={settings.theme}
                            isActive={activeParagraphId === item.id} charIndex={-1} tempoMode={tempoMode}
                            onSpeak={() => handleDoubleClickParagraph(item.offsetInChapter)}
                            paragraphOffset={item.offsetInChapter}
                            isChapterStart={item.isChapterStart}
                            bookId={bookId}
                          />
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            ) : (
              <>
                {virtualItems.map(item => (
                  <div
                    key={item.id}
                    className="absolute left-0 w-full"
                    style={{ top: item.start }}
                    ref={el => measureBlock(item.id, el as HTMLDivElement)}
                  >
                    {item.type === 'cover' && (
                      <div className="py-20 text-center">
                        <h1 className="text-5xl font-black mb-4">{bookTitle}</h1>
                        <p className="text-xl text-blue-500 uppercase tracking-widest">{bookAuthor}</p>
                        {bookCover && (
                          <img
                            src={bookCover}
                            alt="Cover"
                            width={256}
                            height={384}
                            className="w-64 mx-auto mt-10 rounded-xl shadow-2xl"
                            fetchPriority="high"
                          />
                        )}
                      </div>
                    )}
                    {item.type === 'title' && <h1 className="text-3xl font-black mb-12 mt-12 text-blue-500 tracking-tight text-center">{item.content}</h1>}
                    {item.type === 'paragraph' && (
                      <div style={{ fontSize: settings.fontSize, lineHeight: settings.lineHeight, fontFamily: settings.fontFamily, maxWidth: "65ch", margin: "0 auto" }} className="text-justify hyphen-auto">
                        <MemoizedParagraph
                          text={item.content} searchQuery={searchQuery} multiHighlights={queryParts} theme={settings.theme}
                          isActive={activeParagraphId === item.id} charIndex={-1} tempoMode={tempoMode}
                          onSpeak={() => handleDoubleClickParagraph(item.offsetInChapter)}
                          paragraphOffset={item.offsetInChapter} isChapterStart={item.isChapterStart}
                          bookId={bookId}
                        />
                      </div>
                    )}
                  </div>
                ))}
              </>
            )}
          </div>
        </div>
      </div>

      <div className="h-1 w-full bg-white/5 relative">
        <div className="h-full bg-blue-500 transition-all duration-300" style={{ width: `${overallProgress}%` }} />
      </div>

      <FeatureLockedModal isOpen={isFeatureLocked} onClose={() => setIsFeatureLocked(false)} />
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
      {showToc && (
        <TableOfContents
          chapters={chapters}
          currentIndex={currentChapterIndex}
          onChapterSelect={onChapterChange}
          onClose={() => setShowToc(false)}
        />
      )}

      <WikiModal wikiData={wikiData} isWikiLoading={isWikiLoading} onClose={() => setWikiData(null)} onSaveWord={handleSaveWord} />
      <RecapModal isOpen={showRecapModal} onClose={() => setShowRecapModal(false)} isGenerating={isGeneratingRecap} text={recapText} />
      <NoteModal isOpen={isAddingNote} onClose={() => setIsAddingNote(false)} onSave={saveNote} selectedText={selectedText} noteDescription={noteDescription} setNoteDescription={setNoteDescription} />
      <ExitWarningModal isOpen={showExitWarning} onClose={() => onClose?.()} onStay={() => setShowExitWarning(false)} dailyGoalMinutes={settings.dailyGoalMinutes} sessionSeconds={sessionSeconds} />
      <NotesPanel show={showNotesPanel} onClose={() => setShowNotesPanel(false)} notes={notes} bookmarks={bookmarks} onDeleteNote={() => { }} onNavigate={() => { }} language={settings.language} />
    </div>
  )
}
