"use client"

import React, { useState, useEffect, useRef, useMemo, useCallback } from "react"
import type { Chapter, ReaderSettings } from "./reader"
import { Button } from "@/components/ui/button"
import {
  Menu, Check, Heart, Copy, Plus, Trash2, ArrowLeft, ArrowRight, List, Pause, Play,
  MoreVertical, Search, Settings, Clock, ChevronRight, ChevronLeft, ChevronUp, ChevronDown,
  Bookmark, X, Volume2, Headphones, Download, Loader2, Sparkles, Zap, Globe, Type,
  Activity, FileText, AlignJustify, Book
} from "lucide-react"
import { useTTS } from "@/hooks/use-tts"
import { Language, translations } from "@/lib/translations"
import { NotesPanel } from "./reading/notes-panel"
import type { Note, Bookmark as BookmarkType } from "./reading/types"
import { WikiModal, WikiResult } from "./reading/wiki-modal"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
  DropdownMenuSeparator,
  DropdownMenuLabel,
} from "@/components/ui/dropdown-menu"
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

interface Voice {
  id: string;
  name: string;
  lang: string;
  category?: string;
}

interface SearchResult {
  chapterIndex: number;
  pageIndex: number;
  text: string;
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
const prepareTextForSpeech = (text: string) => {
  if (!text) return "";
  return text.split("\n").map(line => {
    const trimmed = line.trim();
    if (trimmed.startsWith("IMG:") || trimmed.includes("<img")) {
      // Replace with a dot for a small pause and spaces to maintain total string length
      return ".".padEnd(line.length, " ");
    }
    return line;
  }).join("\n");
}

// Optimized Paragraph component for fast rendering
const MemoizedParagraph = React.memo(({
  text,
  searchQuery,
  multiHighlights = [],
  theme,
  isMainPage,
  isActive,
  charIndex = -1,
  tempoMode = 'off'
}: {
  text: string,
  searchQuery: string,
  multiHighlights?: string[],
  theme: string,
  isMainPage?: boolean,
  isActive?: boolean,
  charIndex?: number,
  tempoMode?: string
}) => {
  // Pre-split words to avoid expensive splitting on every charIndex update (60fps)
  const wordsWithOffsets = useMemo(() => {
    const words = text.split(/(\s+)/);
    let currentPos = 0;
    return words.map(word => {
      const start = currentPos;
      currentPos += word.length;
      return { word, start, end: currentPos };
    });
  }, [text]);

  const content = useMemo(() => {
    if (text === "---" || text === "***") {
      return <hr className="my-12 border-t border-white/10 w-1/3 mx-auto" />
    }

    if (text.startsWith("IMG:") || text.includes("<img")) {
      const srcMatch = text.match(/src="([^"]+)"/) || [null, text.replace("IMG:", "").trim()]
      const src = srcMatch[1]
      return (
        <figure className="my-8 space-y-3 break-inside-avoid">
          <div className="relative group overflow-hidden rounded-2xl border border-white/10 bg-white/5 mx-auto w-fit max-w-full shadow-2xl">
            <img
              src={src}
              alt="Illustration"
              className="block h-auto max-w-full object-contain max-h-[65vh] transition-transform duration-700 group-hover:scale-[1.01]"
              loading="lazy"
            />
          </div>
        </figure>
      )
    }

    const highlights = [...multiHighlights]
    if (searchQuery.trim()) highlights.push(searchQuery.trim())

    if (highlights.length === 0) {
      if (!isActive || charIndex === -1) return text;

      return wordsWithOffsets.map((item, i) => {
        const isCurrentWord = charIndex >= item.start && charIndex < item.end
        if (item.word.trim() === "") return item.word

        return (
          <span
            key={i}
            className={`relative inline transition-all duration-150 ${isCurrentWord ? 'text-blue-400 font-bold' : ''}`}
          >
            {item.word}
            {isCurrentWord && (
              <span className={`absolute -bottom-0.5 left-0 right-0 h-[2.5px] rounded-full animate-in fade-in zoom-in-75 duration-200 ${tempoMode === 'smooth'
                ? 'bg-cyan-400 shadow-[0_0_12px_#22d3ee,0_0_24px_#22d3ee] animate-pulse'
                : 'bg-blue-500 shadow-[0_0_10px_#3b82f6,0_0_20px_#3b82f6]'
                }`} />
            )}
          </span>
        )
      })
    }

    const sorted = highlights.filter(h => h.length > 0).sort((a, b) => b.length - a.length)
    if (sorted.length === 0) {
      if (!isActive) return text;
      return wordsWithOffsets.map((item, i) => {
        const isCurrentWord = charIndex >= item.start && charIndex < item.end
        if (item.word.trim() === "") return item.word
        return (
          <span key={i} className={`relative inline transition-all duration-150 ${isCurrentWord ? 'text-blue-400 font-bold' : ''}`}>
            {item.word}
            {isCurrentWord && (
              <span className={`absolute -bottom-0.5 left-0 right-0 h-[2.5px] rounded-full animate-in fade-in zoom-in-75 duration-200 ${tempoMode === 'smooth'
                ? 'bg-cyan-400 shadow-[0_0_12px_#22d3ee,0_0_24px_#22d3ee] animate-pulse'
                : 'bg-blue-500 shadow-[0_0_10px_#3b82f6,0_0_20px_#3b82f6]'
                }`} />
            )}
          </span>
        )
      })
    }

    const pattern = `(${sorted.map(h => h.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|')})`
    const regex = new RegExp(pattern, 'gi')
    const parts = text.split(regex)

    let partOffset = 0
    return parts.map((part, index) => {
      const start = partOffset
      partOffset += part.length
      const lowerPart = part.toLowerCase()
      const isSearchMatch = searchQuery.trim() && lowerPart === searchQuery.trim().toLowerCase()
      const isMultiMatch = multiHighlights.some(h => lowerPart === h.toLowerCase())
      const isCurrentPart = isActive && charIndex >= start && charIndex < partOffset

      if (isSearchMatch || isMultiMatch) {
        return (
          <mark
            key={index}
            className={`relative p-0 rounded-sm ring-1 transition-all ${isSearchMatch
              ? "bg-blue-500/40 text-white ring-blue-500/20"
              : "bg-purple-500/30 text-purple-200 ring-purple-500/20"
              }`}
          >
            {part}
            {isCurrentPart && (
              <span className="absolute -bottom-px left-0 right-0 h-1 bg-white/60 rounded-full shadow-[0_0_10px_white]" />
            )}
          </mark>
        )
      }

      if (isCurrentPart) {
        // Active part but not a highlight - split into words to find exact position
        const words = part.split(/(\s+)/)
        let innerPos = start
        return words.map((word, j) => {
          const wStart = innerPos
          innerPos += word.length
          const isWord = charIndex >= wStart && charIndex < innerPos
          if (word.trim() === "") return word
          return (
            <span key={`${index}-${j}`} className={`relative inline transition-all duration-150 ${isWord ? 'text-blue-400 font-bold' : ''}`}>
              {word}
              {isWord && (
                <span className={`absolute -bottom-0.5 left-0 right-0 h-[2.5px] rounded-full animate-in fade-in zoom-in-75 duration-200 ${tempoMode === 'smooth'
                  ? 'bg-cyan-400 shadow-[0_0_12px_#22d3ee,0_0_24px_#22d3ee] animate-pulse'
                  : 'bg-blue-500 shadow-[0_0_10px_#3b82f6,0_0_20px_#3b82f6]'
                  }`} />
              )}
            </span>
          )
        })
      }

    })
  }, [text, searchQuery, multiHighlights, isActive, charIndex, wordsWithOffsets, tempoMode])

  const isBlock = text === "---" || text === "***" || text.startsWith("IMG:") || text.includes("<img")
  const isPossibleHeader = text.length < 50 || text.startsWith("Наблюдение") || text.includes("Глава")

  return (
    <div
      style={{
        textIndent: (isBlock || isPossibleHeader) ? "0" : "2em",
        color: isActive ? undefined : (theme === "sepia" ? "#5c4b37" : "#888"),
        fontFamily: "inherit",
        backgroundColor: isActive
          ? (tempoMode === 'smooth' ? "rgba(34,211,238,0.06)" : "rgba(59,130,246,0.05)")
          : "transparent",
        borderRadius: "8px",
        padding: isActive ? "4px 8px" : "0",
        margin: "0 0 32px 0",
        borderLeft: (isActive && tempoMode === 'smooth') ? "2px solid #22d3ee" : "none",
        transition: "all 0.4s ease"
      }}
    >
      <div className="relative">
        {content}
      </div>
    </div>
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
  const [showTempoPicker, setShowTempoPicker] = useState(false)
  const isAutoReadingRef = useRef(false)

  const VOICES = [
    // Premium Ukrainian
    { name: "Volodymyr (UA Man)", id: "pwfUObaNG29PitX1ZmwL", lang: "uk" },
    { name: "Mariya (UA Women)", id: "2OXYbN1uGomXXJtv9Dq6", lang: "uk" },
    { name: "Kate (UA Women)", id: "FqTvupDLWXjo91Dte1vR", lang: "uk" },
    { name: "Andriy (UA Man)", id: "hWHihsTve3RbzG4PHDBQ", lang: "uk" },
    { name: "Ostap (UA Man)", id: "69zpxuRbhS2AbD1ay0Bn", lang: "uk" },
    { name: "Olena (UA Women)", id: "jBpfSssL4P9pUvC9P6sU", lang: "uk" },
    // Premium International
    { name: "Rachel (Women)", id: "21m00Tcm4TlvDq8ikWAM", lang: "en" },
    { name: "Adam (Man)", id: "pNInz6ovClq8no9PByAy", lang: "en" },
    { name: "Bella (Women)", id: "EXAVITQu4vr4xnSDxMaL", lang: "en" },
    { name: "Antoni (Man)", id: "ERXw7H8tV0OP7v9rjS9F", lang: "en" },
    { name: "Clyde (Hard)", id: "2Eiw79fBfAh2fS5n4t31", lang: "en" },
  ]
  const [timeRemaining, setTimeRemaining] = useState(intervalMinutes * 60)
  const [isPaused, setIsPaused] = useState(false)
  const [showControls, setShowControls] = useState(true)
  const [selectedText, setSelectedText] = useState("")
  const [selectionBox, setSelectionBox] = useState<{ top: number; left: number } | null>(null)
  const [wikiData, setWikiData] = useState<WikiResult | null>(null)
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
  const [bookmarks, setBookmarks] = useState<BookmarkType[]>([])
  const [isAddingNote, setIsAddingNote] = useState(false)
  const [noteDescription, setNoteDescription] = useState("")
  const [showNotesPanel, setShowNotesPanel] = useState(false)
  const [recapText, setRecapText] = useState<string | null>(null)
  const [isGeneratingRecap, setIsGeneratingRecap] = useState(false)
  const [showRecapModal, setShowRecapModal] = useState(false)
  const [isFlipping, setIsFlipping] = useState(false)
  const [flipDirection, setFlipDirection] = useState<'next' | 'prev' | null>(null)
  // Scroll Sync Ref
  const isSyncingScroll = useRef(false)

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

  // Create Virtual Blocks from Chapters
  useEffect(() => {
    const blocks: VirtualBlock[] = []

    chapters.forEach((chapter, chIdx) => {
      let chapterOffset = 0
      const isIntro = chIdx === 0 && (chapter.title.toLowerCase().includes("intro") || chIdx === 0)

      if (isIntro && chIdx === 0) {
        blocks.push({
          id: `ch-${chIdx}-cover`,
          chapterIndex: chIdx,
          content: "",
          type: 'cover',
          offsetInChapter: 0,
          estimatedHeight: 600
        })
      } else {
        blocks.push({
          id: `ch-${chIdx}-title`,
          chapterIndex: chIdx,
          content: chapter.title,
          type: 'title',
          offsetInChapter: 0,
          estimatedHeight: 120
        })
        chapterOffset = chapter.title.length + 2
      }

      const paragraphs = chapter.content.split("\n").filter(p => p.trim())
      paragraphs.forEach((p, pIdx) => {
        const text = p.trim()
        if (!text) {
          chapterOffset += p.length + 2
          return
        }

        const isImage = text.startsWith("IMG:") || text.includes("<img")

        let estimatedH = 100
        if (isImage) {
          estimatedH = 400
        } else {
          const charsPerLine = settings.fontSize > 30 ? 45 : settings.fontSize > 24 ? 55 : 75
          const lines = Math.ceil(text.length / charsPerLine)
          const lineHeightPx = settings.fontSize * settings.lineHeight
          estimatedH = Math.max(80, lines * lineHeightPx + 40)
        }

        blocks.push({
          id: `ch-${chIdx}-p-${pIdx}`,
          chapterIndex: chIdx,
          content: text,
          type: 'paragraph',
          offsetInChapter: chapterOffset,
          estimatedHeight: estimatedH
        })
        chapterOffset += p.length + 2
      })
    })

    setVirtualBlocks(blocks)
    // Reset heights when font/settings change to force re-render/re-measure
    setBlockHeights({})
    rowCache.current = {}
  }, [chapters, bookTitle, settings.fontSize, settings.lineHeight, settings.fontFamily])

  // Virtualizer Calculation
  const { virtualItems, totalHeight, activeChapterIndex } = useMemo(() => {
    let currentY = 0
    const items = []
    let activeCh = currentChapterIndex

    // Buffer for smooth scrolling (pixels)
    const BUFFER = 800
    const visibleStart = Math.max(0, scrollTop - BUFFER)
    const visibleEnd = scrollTop + viewportHeight + BUFFER

    for (const block of virtualBlocks) {
      const height = blockHeights[block.id] || block.estimatedHeight

      // Check if visible
      if (currentY + height > visibleStart && currentY < visibleEnd) {
        items.push({
          ...block,
          start: currentY,
          height
        })
      }

      // Update active chapter based on the block strictly at the top of the viewport
      if (currentY <= scrollTop + 100 && currentY + height > scrollTop + 100) {
        activeCh = block.chapterIndex
      }

      currentY += height
    }

    return { virtualItems: items, totalHeight: currentY, activeChapterIndex: activeCh }
  }, [virtualBlocks, scrollTop, viewportHeight, blockHeights, currentChapterIndex])

  // Sync active chapter from scroll
  useEffect(() => {
    if (settings.scrollMode && activeChapterIndex !== currentChapterIndex && !isSyncingScroll.current) {
      onChapterChange(activeChapterIndex)
    }
  }, [activeChapterIndex, currentChapterIndex, onChapterChange, settings.scrollMode])

  // Measure measured blocks
  const measureBlock = useCallback((id: string, node: HTMLDivElement | null) => {
    if (node) {
      const h = node.getBoundingClientRect().height
      if (rowCache.current[id] !== h) {
        rowCache.current[id] = h
        // Debounce state updates to avoid thrashing? 
        // For "instant" feel, we might want immediate, but batching is safer.
        // React 18 batches automatically.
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
          content: currentChapter?.content?.slice(0, 10000) || "",
          aiSettings: settings // ReaderSettings now includes AI fields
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

  // Helper function to paginate content exactly as it will be rendered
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

      // Split long paragraphs if they exceed the remaining space on the page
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
    return paginateContent(currentChapter.content, effectiveWordsPerPage)
  }, [currentChapter, settings.wordsPerPage, settings.twoColumns, paginateContent])

  const currentPageContent = pages[currentPage] || ""
  const totalPages = pages.length

  // Calculate EXACT stats for all chapters to ensure progress bar and page counts are 100% accurate
  const chapterStats = useMemo(() => {
    const effectiveWordsPerPage = settings.twoColumns ? settings.wordsPerPage * 2 : settings.wordsPerPage
    return chapters.map(ch => {
      const chapterPages = paginateContent(ch.content, effectiveWordsPerPage)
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

  // Dynamic Page Calculation for Scroll Mode (FBReader style)
  const { viewCurrentPage, viewTotalPages } = useMemo(() => {
    if (!settings.scrollMode) {
      return {
        viewCurrentPage: pagesReadBefore + currentPage + 1,
        viewTotalPages: totalPagesInBook
      }
    }

    // Virtual Pages logic: 1 page = 1 viewport height
    const vHeight = viewportHeight || window.innerHeight || 800
    const totalVirtual = Math.ceil(totalHeight / vHeight) || 1
    // Add offset (0.3 of viewport) so page changes naturally as user reads
    const currentVirtual = Math.floor((scrollTop + vHeight * 0.3) / vHeight) + 1

    return {
      viewCurrentPage: Math.min(currentVirtual, totalVirtual),
      viewTotalPages: totalVirtual
    }
  }, [settings.scrollMode, pagesReadBefore, currentPage, totalPagesInBook, totalHeight, viewportHeight, scrollTop])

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

  // Animation wrapper for page changes
  const animatePageChange = useCallback((dir: 'next' | 'prev', callback: () => void) => {
    // If it's page mode, we add a tiny bit of feedback delay for the appearance effect
    if (!settings.scrollMode) {
      setIsFlipping(true);
      setTimeout(() => {
        callback();
        setIsFlipping(false);
      }, 50);
    } else {
      callback();
    }
  }, [settings.scrollMode])

  const goToNextPage = useCallback(() => {
    if (currentPage < totalPages - 1) {
      onPageChange(currentPage + 1, currentPageContent)
    } else if (currentChapterIndex < chapters.length - 1) {
      onPageChange(0, currentPageContent)
      onChapterChange(currentChapterIndex + 1)
    }
  }, [currentPage, totalPages, currentChapterIndex, chapters.length, currentPageContent, onPageChange, onChapterChange])

  const goToPrevPage = useCallback(() => {
    if (currentPage > 0) {
      onPageChange(currentPage - 1)
    } else if (currentChapterIndex > 0) {
      const prevChapter = chapters[currentChapterIndex - 1]
      const prevWords = prevChapter.content.split(/\s+/).length
      const effectiveWordsPerPage = settings.twoColumns ? settings.wordsPerPage * 2 : settings.wordsPerPage
      const lastPage = Math.max(0, Math.ceil(prevWords / effectiveWordsPerPage) - 1)
      onChapterChange(currentChapterIndex - 1)
      setTimeout(() => onPageChange(lastPage), 50)
    }
  }, [currentPage, currentChapterIndex, chapters, settings.wordsPerPage, settings.twoColumns, onPageChange, onChapterChange])

  // Handle discrete navigation (keys/buttons) with potential animation
  const handleDiscreteNavigation = useCallback((dir: 'next' | 'prev') => {
    if (showSearch || isAddingNote || showRecapModal) return

    if (settings.scrollMode) {
      // In scroll mode, discrete navigation should scrolls smoothly
      const container = scrollAreaRef.current;
      if (container) {
        const scrollAmount = container.clientHeight * 0.9;
        container.scrollBy({ top: dir === 'next' ? scrollAmount : -scrollAmount, behavior: 'smooth' });
      }
    } else {
      // In page mode, trigger normal page turn with animation wrapper
      animatePageChange(dir, () => {
        if (dir === 'next') goToNextPage();
        else goToPrevPage();
      });
    }
  }, [settings.scrollMode, showSearch, isAddingNote, showRecapModal, goToNextPage, goToPrevPage, animatePageChange]);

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

  // Search Result Navigation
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

  // Navigation & Shortcuts Handler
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
      if (isAddingNote || showSearch || showRecapModal) return
      if (settings.scrollMode) return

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
  }, [handleDiscreteNavigation, toggleBookmark, onToggleSettings, onToggleToc, settings.hotkeys, settings.scrollMode, isAddingNote, showSearch, showRecapModal])

  // Click handler for toggling controls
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

  // Sync scroll on mode change (simplified for virtualizer)
  useEffect(() => {
    if (settings.scrollMode && scrollAreaRef.current) {
      // We might want to scroll to the active chapter's start position?
      // For now, let's just let the virtualizer restore position if needed or start at 0
    }
  }, [settings.scrollMode]);

  // Viewport Resizer
  useEffect(() => {
    if (!scrollAreaRef.current) return

    // Initial measure
    setViewportHeight(scrollAreaRef.current.clientHeight)

    const resizeObserver = new ResizeObserver(entries => {
      for (const entry of entries) {
        setViewportHeight(entry.contentRect.height)
      }
    })
    resizeObserver.observe(scrollAreaRef.current)
    return () => resizeObserver.disconnect()
  }, [])


  // Handle scroll position when chapter or page changes
  useEffect(() => {
    if (!scrollAreaRef.current) return

    if (!settings.scrollMode) {
      // Page Mode: Always scroll to top on page/chapter change
      scrollAreaRef.current.scrollTop = 0
    } else {
      // Scroll Mode: If the currentChapterIndex changed externally (e.g. TOC), scroll to its start
      if (activeChapterIndex !== currentChapterIndex && !isSyncingScroll.current) {
        let targetY = 0
        for (const block of virtualBlocks) {
          if (block.chapterIndex === currentChapterIndex) break
          targetY += blockHeights[block.id] || block.estimatedHeight
        }

        isSyncingScroll.current = true
        scrollAreaRef.current.scrollTop = targetY
        setScrollTop(targetY)
        // Reset syncing ref after a short delay to allow the scroll event to settle
        const timer = setTimeout(() => { isSyncingScroll.current = false }, 150)
        return () => clearTimeout(timer)
      }
    }
  }, [currentPage, currentChapterIndex, settings.scrollMode, virtualBlocks, blockHeights, activeChapterIndex])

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

    // Immediately hide the selection tooltip to prevent interference
    setSelectionBox(null)

    setIsWikiLoading(true)
    // setActiveWikiTab('classic') // State moved to component
    try {
      const res = await fetch(`/api/wiki-lookup?term=${encodeURIComponent(term)}&lang=${settings.language}`)
      const data = await res.json()
      if (!data.error) {
        setWikiData(data)
      }
    } catch (err) {
      console.error(err)
    } finally {
      setIsWikiLoading(false)
      // Clear selected text only after modal is ready or failed
      // to avoid re-triggering selection logic
      setSelectedText("")
    }
  }
  // Handle auto-reading continuation after page/chapter change
  useEffect(() => {
    if (isAutoReadingRef.current) {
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

      const textToPlay = settings.scrollMode ? currentChapter.content : currentPageContent;
      if (textToPlay) {
        play(prepareTextForSpeech(textToPlay), voiceId, handleAutoContinue);
      }
    }
  }, [currentPage, currentChapterIndex, voiceId, settings.scrollMode]);

  // Turn off auto-reading if manually stopped
  useEffect(() => {
    if (!isPlaying) {
      // We only want to stop auto-reading if the user manually stopped it or it's not buffering
      // If it's buffering, we are still "playing"
      if (!isBuffering) {
        // isAutoReadingRef.current = false;
        // Actually, wait, when a chapter changes, isPlaying becomes false momentarily.
        // So we don't clear it here blindly.
      }
    }
  }, [isPlaying, isBuffering]);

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
          const isImage = paragraph.startsWith("IMG:") || paragraph.includes("<img")
          const words = isImage ? 50 : paragraph.split(/\s+/).length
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
      }
    }, 400)

    return () => clearTimeout(timer)
  }, [searchQuery, chapters, settings.wordsPerPage, settings.twoColumns])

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
          <Button variant="ghost" size="icon" className="h-8 w-8 sm:h-7 sm:w-7 text-gray-400 hover:text-white" onClick={goToPrevPage} title={t.prevPage}>
            <ArrowLeft className="w-4 h-4 sm:w-3.5 sm:h-3.5" />
          </Button>
          <Button variant="ghost" size="icon" className="h-8 w-8 sm:h-7 sm:w-7 text-gray-400 hover:text-white" onClick={goToNextPage} title={t.nextPage}>
            <ArrowRight className="w-4 h-4 sm:w-3.5 sm:h-3.5" />
          </Button>
          <div className="h-4 w-px bg-white/10 mx-0.5" />
          <Button
            variant="ghost"
            size="icon"
            className="h-8 w-8 sm:h-7 sm:w-7 text-gray-400 hover:text-white"
            onClick={onToggleToc}
            title={t.toc}
          >
            <Menu className="w-4 h-4 sm:w-3.5 sm:h-3.5" />
          </Button>
        </div>

        {/* Right Side: Tools & Timer */}
        <div className="flex items-center gap-0.5 sm:gap-1">
          {/* Mobile "More" Menu - Groups secondary actions on small screens */}
          <div className="flex sm:hidden">
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="ghost" size="icon" className="h-8 w-8 text-gray-400 hover:text-white">
                  <MoreVertical className="w-4 h-4" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-56 bg-[#18181b] border-white/10 text-white p-1">
                <DropdownMenuLabel className="text-[10px] text-white/40 uppercase tracking-widest px-2 py-1.5">{t.materials}</DropdownMenuLabel>
                <DropdownMenuItem onClick={() => setShowNotesPanel(!showNotesPanel)} className="rounded-lg">
                  <List className="mr-2 h-4 w-4" />
                  <span>{t.notes}</span>
                </DropdownMenuItem>
                <DropdownMenuItem onClick={onShowSupport} className="rounded-lg">
                  <Heart className="mr-2 h-4 w-4 text-rose-400" />
                  <span>{t.support}</span>
                </DropdownMenuItem>
                <DropdownMenuItem onClick={handleGenerateRecap} className="rounded-lg">
                  <FileText className="mr-2 h-4 w-4 text-amber-400" />
                  <span>{t.aiRecap}</span>
                </DropdownMenuItem>

                <DropdownMenuSeparator className="bg-white/5 my-1" />

                {canDownload && (
                  <DropdownMenuItem onClick={downloadAudio} className="rounded-lg">
                    <Download className="mr-2 h-4 w-4 text-blue-400" />
                    <span>{t.download}</span>
                  </DropdownMenuItem>
                )}

                <DropdownMenuItem onClick={() => setShowSpeedPicker(!showSpeedPicker)} className="rounded-lg">
                  <Zap className="mr-2 h-4 w-4 text-amber-500" />
                  <span>Скорость ({playbackRate}x)</span>
                </DropdownMenuItem>
                <DropdownMenuItem onClick={() => setTempoMode(tempoMode === 'smooth' ? 'off' : 'smooth')} className="rounded-lg">
                  <Activity className={`mr-2 h-4 w-4 ${tempoMode === 'smooth' ? 'text-cyan-400' : ''}`} />
                  <span>Темп {tempoMode === 'smooth' ? 'Smooth' : 'Normal'}</span>
                </DropdownMenuItem>

                <DropdownMenuSeparator className="bg-white/5 my-1" />

                <DropdownMenuItem onClick={onToggleSettings} className="rounded-lg">
                  <Settings className="mr-2 h-4 w-4" />
                  <span>{t.settings}</span>
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>

          {/* Desktop/Tablet Tools - Individually visible on larger screens */}
          <div className="hidden sm:flex items-center gap-1">
            <Button
              variant="ghost"
              size="icon"
              className={`h-7 w-7 transition-colors ${showNotesPanel ? 'text-purple-400 bg-purple-500/10' : 'text-gray-400 hover:text-white'}`}
              onClick={() => setShowNotesPanel(!showNotesPanel)}
              title={t.notes}
            >
              <List className="w-3.5 h-3.5" />
            </Button>

            <Button
              variant="ghost"
              size="icon"
              className="h-7 w-7 text-rose-400/80 hover:text-rose-400"
              onClick={onShowSupport}
              title={t.support}
            >
              <Heart className="w-3.5 h-3.5 fill-current" />
            </Button>

            <Button
              variant="ghost"
              size="icon"
              className={`h-7 w-7 transition-colors ${showRecapModal ? 'text-amber-400 bg-amber-500/10' : 'text-gray-400 hover:text-white'}`}
              onClick={handleGenerateRecap}
              title={t.aiRecap}
            >
              <FileText className="w-3.5 h-3.5" />
            </Button>

            <div className="hidden md:flex items-center gap-2 border-r border-white/10 pr-3 mr-1">
              <Clock className="w-3 h-3 text-gray-500" />
              <span className="text-[10px] font-mono text-gray-500">{formatTime(timeRemaining)}</span>
            </div>
          </div>

          {/* Voice/TTS Controls - Visible on all devices because it's a primary feature */}
          <div className="flex items-center gap-1">
            <div className="relative">
              <Button
                variant="ghost"
                size="icon"
                className={`h-8 w-8 sm:h-7 sm:w-7 transition-colors ${isPlaying ? 'text-green-400 bg-green-500/10' : 'text-gray-400 hover:text-white'}`}
                onContextMenu={(e) => { e.preventDefault(); setShowVoicePicker(!showVoicePicker); }}
                title={isPlaying ? "Остановить" : "Озвучить (Правый клик для выбора голоса)"}
                onClick={() => {
                  const handleAutoContinue = () => {
                    if (!settings.scrollMode) {
                      isAutoReadingRef.current = true;
                      goToNextPage();
                    } else {
                      if (currentChapterIndex < chapters.length - 1) {
                        isAutoReadingRef.current = true;
                        onChapterChange(currentChapterIndex + 1);
                      }
                    }
                  }

                  if (settings.scrollMode) {
                    isAutoReadingRef.current = !isPlaying;
                    toggle(prepareTextForSpeech(currentChapter.content), voiceId, handleAutoContinue)
                  } else {
                    isAutoReadingRef.current = !isPlaying;
                    toggle(prepareTextForSpeech(currentPageContent), voiceId, handleAutoContinue)
                  }
                }}
              >
                {isBuffering ? (
                  <Loader2 className="w-4 h-4 sm:w-3.5 sm:h-3.5 animate-spin" />
                ) : isPlaying ? (
                  <Volume2 className="w-4 h-4 sm:w-3.5 sm:h-3.5" />
                ) : (
                  <Headphones className="w-4 h-4 sm:w-3.5 sm:h-3.5" />
                )}
              </Button>

              {showVoicePicker && (
                <div className="absolute top-10 right-0 w-64 bg-[#1c1c1e] border border-white/10 rounded-xl shadow-3xl p-1 z-120 animate-in zoom-in-95 duration-200">
                  <div className="max-h-75 overflow-y-auto custom-scrollbar">
                    <div className="px-3 py-2 text-[10px] font-bold text-blue-500 uppercase tracking-widest border-b border-white/5 mb-1 flex items-center gap-1">
                      <Sparkles className="w-3 h-3" />
                      ElevenLabs (Українська)
                    </div>
                    {VOICES.filter(v => v.lang === "uk").map((v: Voice) => (
                      <button
                        key={v.id}
                        className={`w-full text-left px-3 py-1.5 text-xs rounded-lg transition-colors flex items-center justify-between ${voiceId === v.id ? "bg-blue-500/20 text-blue-400" : "text-white/60 hover:bg-white/5 hover:text-white"}`}
                        onClick={() => {
                          setVoiceId(v.id);
                          setShowVoicePicker(false);
                          if (isPlaying) {
                            play(prepareTextForSpeech(settings.scrollMode ? (currentChapter?.content || "") : currentPageContent), v.id, undefined, true);
                          }
                        }}
                      >
                        <div className="flex flex-col">
                          <span>{v.name}</span>
                          <span className="text-[8px] opacity-40">Premium UA Quality</span>
                        </div>
                        {voiceId === v.id && <Check className="w-3 h-3" />}
                      </button>
                    ))}

                    <div className="px-3 py-2 text-[10px] font-bold text-amber-500 uppercase tracking-widest border-b border-white/5 mt-2 mb-1">
                      ElevenLabs (International)
                    </div>
                    {VOICES.filter(v => v.lang !== "uk").map((v: any) => (
                      <button
                        key={v.id}
                        className={`w-full text-left px-3 py-1.5 text-xs rounded-lg transition-colors flex items-center justify-between ${voiceId === v.id ? "bg-blue-500/20 text-blue-400" : "text-white/60 hover:bg-white/5 hover:text-white"}`}
                        onClick={() => {
                          setVoiceId(v.id);
                          setShowVoicePicker(false);
                          if (isPlaying) {
                            play(prepareTextForSpeech(settings.scrollMode ? currentChapter.content : currentPageContent), v.id, undefined, true);
                          }
                        }}
                      >
                        <div className="flex flex-col">
                          <span>{v.name}</span>
                          <span className="text-[8px] opacity-40">Premium Quality</span>
                        </div>
                        {voiceId === v.id && <Check className="w-3 h-3" />}
                      </button>
                    ))}

                    <div className="px-3 py-2 text-[10px] font-bold text-white/40 uppercase tracking-widest border-b border-white/5 mt-2 mb-1">
                      Системные (Free)
                    </div>
                    {availableVoices?.map((v: Voice) => (
                      <button
                        key={v.id}
                        className={`w-full text-left px-3 py-1.5 text-xs rounded-lg transition-colors flex items-center justify-between ${voiceId === v.id ? "bg-white/10 text-white" : "text-white/60 hover:bg-white/5 hover:text-white"}`}
                        onClick={() => {
                          setVoiceId(v.id);
                          setShowVoicePicker(false);
                          if (isPlaying) {
                            play(prepareTextForSpeech(settings.scrollMode ? currentChapter.content : currentPageContent), v.id, undefined, true);
                          }
                        }}
                      >
                        <span className="truncate max-w-37.5">{v.name}</span>
                        {voiceId === v.id && <Check className="w-3 h-3" />}
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {/* Desktop-only secondary tools */}
            <div className="hidden sm:flex items-center gap-1">
              {canDownload && (
                <Button
                  variant="ghost"
                  size="icon"
                  className="h-7 w-7 text-blue-400 hover:text-blue-300"
                  onClick={downloadAudio}
                  title={t.download}
                >
                  <Download className="w-3.5 h-3.5" />
                </Button>
              )}

              <div className="relative">
                <Button
                  variant="ghost"
                  size="icon"
                  className={`h-7 w-7 transition-colors ${showSpeedPicker ? 'text-amber-500 bg-amber-500/10' : 'text-gray-400 hover:text-white'}`}
                  onClick={() => setShowSpeedPicker(!showSpeedPicker)}
                  title="Скорость"
                >
                  <Zap className="w-3.5 h-3.5" />
                </Button>
                {showSpeedPicker && (
                  <div className="absolute top-9 right-0 w-24 bg-[#1c1c1e] border border-white/10 rounded-xl shadow-3xl p-1 z-120 animate-in zoom-in-95 duration-200">
                    {[0.8, 1.0, 1.2, 1.5, 2.0].map(speed => (
                      <button
                        key={speed}
                        className={`w-full text-left px-3 py-1.5 text-xs rounded-lg transition-colors ${playbackRate === speed ? "bg-amber-500/20 text-amber-500" : "text-white/60 hover:bg-white/5 hover:text-white"}`}
                        onClick={() => { setPlaybackRate(speed); setShowSpeedPicker(false); }}
                      >
                        {speed}x
                      </button>
                    ))}
                  </div>
                )}
              </div>

              <Button
                variant="ghost"
                className={`h-7 px-2 text-[10px] font-mono flex items-center gap-1 ${tempoMode === 'smooth' ? 'text-cyan-400' : 'text-gray-400 hover:text-white'}`}
                onClick={() => setTempoMode(tempoMode === 'smooth' ? 'off' : 'smooth')}
                title="Smooth Mode"
              >
                <Activity className={`w-3 h-3 ${tempoMode === 'smooth' ? 'animate-pulse' : ''}`} />
                <span>SMOOTH</span>
              </Button>

              <Button
                variant="ghost"
                size="icon"
                className={`h-7 w-7 transition-colors ${showSearch ? 'text-blue-500 bg-blue-500/10' : 'text-gray-400 hover:text-white'}`}
                onClick={() => setShowSearch(!showSearch)}
                title={t.search}
              >
                <Search className="w-3.5 h-3.5" />
              </Button>

              <Button
                variant="ghost"
                size="icon"
                className="h-7 w-7 text-gray-400 hover:text-white"
                onClick={onToggleSettings}
                title={t.settings}
              >
                <Settings className="w-3.5 h-3.5" />
              </Button>
            </div>
          </div>
        </div>
      </div>

      {/* FBReader Style Sticky Header */}
      <div className="sticky top-0 z-40 w-full h-7 bg-black/60 backdrop-blur-md border-b border-white/5 flex items-center justify-between px-10 text-[9px] uppercase tracking-widest text-white/20 font-medium select-none pointer-events-none">
        <div className="truncate max-w-[60%]">
          {currentChapter?.title || "Reading"}
        </div>
        <div className="flex items-center gap-4">
          <span className="hidden sm:inline opacity-50">{bookTitle}</span>
          <span className="text-white/50 bg-white/5 px-2 py-0.5 rounded-sm">
            {settings.scrollMode ? (
              // Enhanced FBReader-like virtual pages
              <>Экран {viewCurrentPage} из {viewTotalPages}</>
            ) : (
              <>Страница {viewCurrentPage} из {viewTotalPages}</>
            )}
          </span>
        </div>
      </div>

      {/* Main Content Area */}
      <div className="flex-1 flex overflow-hidden relative">
        {/* Navigation Zones - Only clickable areas turned into discrete zones */}
        <div
          className={`
            nav-zone absolute left-0 top-0 bottom-0 w-12 sm:w-16 z-30 cursor-pointer group flex items-center justify-center transition-all duration-500
            ${showControls ? "opacity-100" : "opacity-0 sm:opacity-100"}
          `}
          onClick={(e) => { e.stopPropagation(); handleDiscreteNavigation('prev'); }}
        >
          <div className="relative flex items-center justify-center">
            <div className="w-1.5 h-24 sm:w-2 sm:h-40 bg-white/10 sm:bg-white/5 rounded-full transition-all duration-300 backdrop-blur-sm group-hover:bg-white/20 sm:group-hover:bg-white/40" />
            <ChevronLeft className="absolute w-4 h-4 sm:w-5 sm:h-5 text-white/40 group-hover:text-white/80 transition-all duration-300" />
          </div>
        </div>

        <div
          className={`
            nav-zone absolute right-0 top-0 bottom-0 w-12 sm:w-16 z-30 cursor-pointer group flex items-center justify-center transition-all duration-500
            ${showControls ? "opacity-100" : "opacity-0 sm:opacity-100"}
          `}
          onClick={(e) => { e.stopPropagation(); handleDiscreteNavigation('next'); }}
        >
          <div className="relative flex items-center justify-center">
            <div className="w-1.5 h-24 sm:w-2 sm:h-40 bg-white/10 sm:bg-white/5 rounded-full transition-all duration-300 backdrop-blur-sm group-hover:bg-white/20 sm:group-hover:bg-white/40" />
            <ChevronRight className="absolute w-4 h-4 sm:w-5 sm:h-5 text-white/40 group-hover:text-white/80 transition-all duration-300" />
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
        <div
          ref={scrollAreaRef}
          className={`flex-1 overflow-y-auto px-6 sm:px-8 lg:px-12 py-2 lg:py-4 custom-scrollbar ${settings.scrollMode ? "scroll-smooth" : ""}`}
          onScroll={(e) => {
            // Use requestAnimationFrame for performance
            const target = e.currentTarget
            requestAnimationFrame(() => {
              setScrollTop(target.scrollTop)
            })
          }}
        >
          <div className="max-w-500 mx-auto min-h-full">
            {settings.scrollMode ? (
              // Virtualized Scroll Mode
              <div
                key="virtual-ribbon"
                className="relative w-full"
                style={{ height: totalHeight }}
              >
                {virtualItems.map((item) => (
                  <div
                    key={item.id}
                    className="absolute top-0 left-0 w-full"
                    style={{
                      transform: `translateY(${item.start}px)`,
                    }}
                    ref={(el) => measureBlock(item.id, el as HTMLDivElement)}
                  >
                    {item.type === 'cover' && (
                      <div className="flex flex-col lg:flex-row gap-8 items-start mb-12 min-h-[50vh] max-w-4xl mx-auto pt-10">
                        <div className="flex-1 space-y-6">
                          <div className="space-y-2">
                            <h1 className="text-3xl sm:text-5xl font-black tracking-tight text-white leading-none">
                              {bookTitle}
                            </h1>
                            <p className="text-xl text-blue-400 font-medium tracking-wide">
                              {bookAuthor}
                            </p>
                          </div>
                          <div className="text-lg opacity-80 leading-relaxed text-justify italic">
                            <p>Приятного чтения.</p>
                          </div>
                        </div>
                        {bookCover && (
                          <div className="shrink-0 mx-auto lg:mx-0">
                            <img
                              src={bookCover}
                              alt="Cover"
                              className="w-56 sm:w-72 h-auto rounded-xl shadow-2xl border border-white/10"
                            />
                          </div>
                        )}
                      </div>
                    )}

                    {item.type === 'title' && (
                      <h1
                        className="font-bold mb-8 mt-12 leading-tight border-l-4 border-blue-500/30 pl-6 cursor-text"
                        style={{
                          fontSize: `${settings.fontSize + 12}px`,
                          fontWeight: settings.fontWeight + 200 > 900 ? 900 : settings.fontWeight + 200,
                          color: settings.theme === "sepia" ? "#3d3226" : settings.theme === "night-plus" ? "#D0D0D0" : "#ffffff",
                          fontFamily: settings.fontFamily === "serif" ? "Merriweather, serif" : "Inter, sans-serif"
                        }}
                      >
                        {item.content}
                      </h1>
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
                          isActive={!isPlaying || (isPlaying && item.chapterIndex === currentChapterIndex && currentCharIndex >= item.offsetInChapter && currentCharIndex < item.offsetInChapter + item.content.length + 10)}
                          charIndex={isPlaying && item.chapterIndex === currentChapterIndex ? currentCharIndex - item.offsetInChapter : -1}
                          tempoMode={tempoMode}
                        />
                      </div>
                    )}
                  </div>
                ))}
              </div>
            ) : (
              // Traditional Page Mode: Render only current chapter page
              <div
                key={`page-${currentChapterIndex}-${currentPage}`}
                className="animate-page-turn"
                style={{
                  fontSize: `${settings.fontSize}px`,
                  lineHeight: settings.lineHeight,
                  fontWeight: settings.fontWeight,
                  fontFamily: settings.fontFamily === "serif"
                    ? "Merriweather, serif"
                    : settings.fontFamily === "sans-serif"
                      ? "Inter, sans-serif"
                      : settings.fontFamily,
                }}
              >
                {currentPage === 0 && currentChapterIndex !== 0 && (
                  <h1
                    className="font-bold mb-12 leading-tight"
                    style={{
                      fontSize: `${settings.fontSize + 12}px`,
                      fontWeight: settings.fontWeight + 200 > 900 ? 900 : settings.fontWeight + 200,
                      color: settings.theme === "sepia" ? "#3d3226" : "#ffffff",
                    }}
                  >
                    {currentChapter?.title}
                  </h1>
                )}

                {/* Cover Page Logic for Traditional Mode */}
                {currentChapterIndex === 0 && currentPage === 0 ? (
                  <div className="flex flex-col lg:flex-row gap-8 items-start mb-8 min-h-[30vh]">
                    <div className="flex-1 space-y-4">
                      <h1 className="text-3xl font-black text-white">{bookTitle}</h1>
                      <p className="text-lg text-blue-400">{bookAuthor}</p>
                      <div className="text-base opacity-70 italic leading-relaxed max-w-2xl">
                        {currentChapter?.content.split("\n\n")
                          .filter(p => !p.trim().startsWith("IMG:") && p.trim().length > 10)
                          .slice(0, 2)
                          .join("\n\n")}
                      </div>
                    </div>
                    {bookCover && (
                      <div className="shrink-0">
                        <img src={bookCover} className="w-48 sm:w-64 h-auto rounded-xl shadow-2xl border border-white/10" alt="Cover" />
                      </div>
                    )}
                  </div>
                ) : null}

                <article
                  className="cursor-default selection:bg-blue-500/20 reading-article"
                  lang={settings.language || "ru"}
                  style={{
                    columnCount: settings.twoColumns ? 2 : 1,
                    columnGap: "6rem",
                    columnRule: settings.twoColumns ? "1px solid rgba(255,255,255,0.06)" : "none",
                    textAlign: "justify",
                    textJustify: "inter-word",
                    hyphens: "auto",
                    WebkitHyphens: "auto",
                  }}
                >
                  <div className="space-y-6">
                    {(() => {
                      const paragraphs = currentPageContent.split("\n\n")
                      let offset = 0
                      return paragraphs.map((paragraph: string, i: number) => {
                        const isImage = paragraph.startsWith("IMG:") || paragraph.includes("<img")
                        const pStart = offset
                        const pEnd = offset + paragraph.length
                        offset += paragraph.length + 2 // +2 for \n\n

                        const isActive = isPlaying && currentCharIndex >= pStart && currentCharIndex <= pEnd + 20 // Buffer for end of paragraph

                        if (currentChapterIndex === 0 && currentPage === 0 && isImage) return null

                        return paragraph.trim() && (
                          <MemoizedParagraph
                            key={i}
                            text={paragraph}
                            searchQuery={searchQuery}
                            multiHighlights={queryParts}
                            theme={settings.theme}
                            isActive={!isPlaying || isActive}
                            charIndex={isActive ? currentCharIndex - pStart : -1}
                            tempoMode={tempoMode}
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

        {/* Feature Locked Modal */}
        {isFeatureLocked && (
          <div className="fixed inset-0 z-150 flex items-center justify-center p-4 bg-black/60 backdrop-blur-md">
            <div className="bg-[#1c1c1e] border border-white/10 w-full max-w-sm rounded-3xl p-8 text-center space-y-6">
              <div className="w-16 h-16 bg-amber-500/10 rounded-full flex items-center justify-center mx-auto">
                <Sparkles className="w-8 h-8 text-amber-500" />
              </div>
              <div className="space-y-2">
                <h3 className="text-xl font-bold text-white">Пробный период истёк</h3>
                <p className="text-sm text-white/60">Для использования AI-функций необходимо приобрести полную версию.</p>
              </div>
              <Button onClick={() => setIsFeatureLocked(false)} className="w-full bg-amber-600 hover:bg-amber-500 py-6 rounded-2xl font-bold">
                Понятно
              </Button>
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
                  placeholder={t.search || "Search..."}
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
                {t.quote}
              </button>
            </div>
          </div>
        )
      }

      {/* Wiki Modal with Tabs */}
      <WikiModal
        wikiData={wikiData}
        isWikiLoading={isWikiLoading}
        onClose={() => setWikiData(null)}
      />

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
      <NotesPanel
        show={showNotesPanel}
        onClose={() => setShowNotesPanel(false)}
        notes={notes}
        bookmarks={bookmarks}
        onDeleteNote={deleteNote}
        onNavigate={(ch, pg) => {
          onChapterChange(ch)
          onPageChange(pg)
        }}
        language={settings.language}
      />
    </div>
  )
}
