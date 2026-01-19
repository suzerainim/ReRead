"use client"

import { useState, useEffect, useRef, useCallback, useMemo } from "react"
import Link from "next/link"
import dynamic from "next/dynamic"
import { useRouter } from "next/navigation"
import { createClient } from "@/lib/supabase/client"
import { UnifiedSettingsDialog } from "@/components/reader/unified-settings-dialog"
import { useSettings } from "@/hooks/use-settings"
import { Button } from "@/components/ui/button"
import { BookOpen, Plus, Search, Trash2, LogOut, Clock, BookMarked, User, Users, ChevronLeft, Loader2, Upload, Play, BarChart3, Activity, Copy, Check, X, Settings } from "lucide-react"

// Lazy load StatsDashboard to reduce initial bundle size
const StatsDashboard = dynamic(
  () => import("@/components/dashboard/stats-dashboard").then(mod => ({ default: mod.StatsDashboard })),
  {
    loading: () => (
      <div className="flex flex-col items-center justify-center py-20 animate-pulse">
        <Loader2 className="w-8 h-8 text-blue-500 animate-spin mb-4" />
        <p className="text-sm text-white/40">Загрузка статистики...</p>
      </div>
    ),
    ssr: false
  }
)
import { parseFB2, isFB2File } from "@/lib/fb2-parser"
import { parseEPUB, isEPUBFile } from "@/lib/epub-parser"
import { parsePDF, isPDFFile } from "@/lib/pdf-parser"
import { Language, translations } from "@/lib/translations"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuLabel,
} from "@/components/ui/dropdown-menu"
import {
  ContextMenu,
  ContextMenuContent,
  ContextMenuItem,
  ContextMenuSeparator,
  ContextMenuTrigger,
  ContextMenuRadioGroup,
  ContextMenuRadioItem,
  ContextMenuLabel,
  ContextMenuSub,
  ContextMenuSubContent,
  ContextMenuSubTrigger,
} from "@/components/ui/context-menu"
import { ListFilter, SortAsc, SortDesc, LayoutGrid, List, TableProperties, Square, Maximize, Columns, Info } from "lucide-react"

interface Book {
  id: string
  title: string
  author: string | null
  cover_url: string | null
  total_pages: number
  created_at: string
  reading_progress: {
    current_chapter: number
    current_page: number
    total_read_time: number
    completed: boolean
  }[]
}

interface LibraryViewProps {
  books: Book[]
  userId: string
}

export function LibraryView({ books: initialBooks, userId }: LibraryViewProps) {
  // --- Hooks and State ---
  const [books, setBooks] = useState(initialBooks)
  const [view, setView] = useState<"books" | "authors" | "recent_added" | "recent_opened" | "recent_downloaded" | "stats">("books")
  const [selectedAuthor, setSelectedAuthor] = useState<string | null>(null)

  // Selection State
  const [selectedBookIds, setSelectedBookIds] = useState<Set<string>>(new Set())
  const [lastSelectedId, setLastSelectedId] = useState<string | null>(null)
  const isSelectionMode = selectedBookIds.size > 0

  const [isUploading, setIsUploading] = useState(false)
  const [uploadStatus, setUploadStatus] = useState("")
  const [isDragging, setIsDragging] = useState(false)
  const [librarySearchQuery, setLibrarySearchQuery] = useState("")
  const [isSidebarOpen, setIsSidebarOpen] = useState(false)
  const { settings, updateSettings } = useSettings()
  const [mounted, setMounted] = useState(false)
  const [isSettingsOpen, setIsSettingsOpen] = useState(false)
  const [selectionMarquee, setSelectionMarquee] = useState<{
    active: boolean;
    startX: number;
    startY: number;
    currentX: number;
    currentY: number;
    initialSelected: Set<string>;
  }>({ active: false, startX: 0, startY: 0, currentX: 0, currentY: 0, initialSelected: new Set() })

  const [sortBy, setSortBy] = useState<"title" | "date" | "author">("date")
  const [sortOrder, setSortOrder] = useState<"asc" | "desc">("desc")
  const [groupBy, setGroupBy] = useState<"none" | "author">("none")

  // View States
  const [viewMode, setViewMode] = useState<"grid" | "list" | "table">("grid")
  const [gridSize, setGridSize] = useState<"small" | "medium" | "large" | "huge">("medium")
  const [showDetails, setShowDetails] = useState(false)

  const mainAreaRef = useRef<HTMLDivElement>(null)

  const t = translations[settings.language].library

  const router = useRouter()
  const supabase = createClient()

  useEffect(() => {
    setMounted(true)
  }, [])

  // --- Filtering Logic ---
  const getFilteredBooks = () => {
    let filtered = [...books]

    // Base filtering for views
    if (view === "recent_opened") {
      filtered = filtered.filter(b => b.reading_progress && b.reading_progress.length > 0)
    }

    if (selectedAuthor) {
      filtered = filtered.filter((b) => (b.author || "Неизвестный автор") === selectedAuthor)
    }

    if (librarySearchQuery.trim()) {
      const q = librarySearchQuery.toLowerCase()
      filtered = filtered.filter(b =>
        b.title.toLowerCase().includes(q) ||
        (b.author || "").toLowerCase().includes(q)
      )
    }

    // Dynamic Sorting
    filtered.sort((a, b) => {
      let comparison = 0
      if (sortBy === "title") {
        comparison = a.title.localeCompare(b.title)
      } else if (sortBy === "author") {
        comparison = (a.author || "").localeCompare(b.author || "")
      } else if (sortBy === "date") {
        comparison = new Date(a.created_at).getTime() - new Date(b.created_at).getTime()
      }

      return sortOrder === "asc" ? comparison : -comparison
    })

    return filtered
  }

  const displayedBooks = useMemo(() => getFilteredBooks(), [books, view, selectedAuthor, librarySearchQuery, sortBy, sortOrder])
  const authors = useMemo(() => Array.from(new Set(books.map((b) => b.author || "Неизвестный автор"))).sort(), [books])

  const EmptyState = ({ type }: { type: 'no_books' | 'no_results' }) => (
    <div className="flex flex-col items-center justify-center p-12 text-center animate-in fade-in zoom-in duration-500 min-h-[50vh]">
      <div className="w-20 h-20 rounded-3xl bg-white/5 flex items-center justify-center mb-6">
        {type === 'no_books' ? (
          <BookMarked className="w-10 h-10 text-white/20" />
        ) : (
          <Search className="w-10 h-10 text-white/20" />
        )}
      </div>
      <h2 className="text-xl font-bold mb-2">
        {type === 'no_books' ? "Ваша библиотека пуста" : "Ничего не найдено"}
      </h2>
      <p className="text-white/40 max-w-xs mx-auto mb-8 text-sm">
        {type === 'no_books'
          ? "Загрузите свою первую книгу в формате TXT, FB2, EPUB или PDF, чтобы начать чтение."
          : `По запросу "${librarySearchQuery}" мы не нашли подходящих книг. Попробуйте изменить параметры поиска.`}
      </p>
      {type === 'no_books' && (
        <Button
          onClick={() => document.getElementById("sidebar-file-input")?.click()}
          className="bg-blue-600 hover:bg-blue-500 rounded-xl px-8"
        >
          Загрузить книгу
        </Button>
      )}
    </div>
  )

  // --- Actions ---

  const handleLogout = async () => {
    await supabase.auth.signOut()
    router.push("/")
    router.refresh()
  }

  const handleDelete = async (bookId: string) => {
    if (!confirm("Удалить эту книгу из библиотеки?")) return

    const { error } = await supabase.from("books").delete().eq("id", bookId)

    if (!error) {
      setBooks(books.filter((b) => b.id !== bookId))
      if (selectedBookIds.has(bookId)) {
        const newSet = new Set(selectedBookIds)
        newSet.delete(bookId)
        setSelectedBookIds(newSet)
      }
    }
  }

  const handleSelectAll = () => {
    if (selectedBookIds.size === displayedBooks.length) {
      setSelectedBookIds(new Set())
    } else {
      setSelectedBookIds(new Set(displayedBooks.map((b: any) => b.id)))
    }
  }

  const handleMassDelete = async () => {
    if (!confirm(`Вы уверены, что хотите удалить ${selectedBookIds.size} книг?`)) return

    const idsToDelete = Array.from(selectedBookIds)
    const { error } = await supabase.from("books").delete().in("id", idsToDelete)

    if (!error) {
      setBooks(prev => prev.filter(b => !selectedBookIds.has(b.id)))
      setSelectedBookIds(new Set())
    } else {
      alert("Ошибка при удалении")
    }
  }

  const handleMassCopy = () => {
    const selectedTitles = books
      .filter(b => selectedBookIds.has(b.id))
      .map(b => `${b.title} - ${b.author || "Неизвестный автор"}`)
      .join("\n")

    navigator.clipboard.writeText(selectedTitles)
    alert("Названия книг скопированы в буфер обмена")
  }

  const handleMassMarkRead = async () => {
    const ids = Array.from(selectedBookIds)
    // Update locally
    setBooks(prev => prev.map(b => {
      if (selectedBookIds.has(b.id)) {
        return {
          ...b,
          reading_progress: [{ ...(b.reading_progress[0] || {}), completed: true, current_page: b.total_pages }]
        }
      }
      return b
    }))

    // Update DB in bulk
    const upsertData = ids.map(id => ({
      book_id: id,
      user_id: userId,
      completed: true,
      current_page: books.find(b => b.id === id)?.total_pages || 0
    }))

    await supabase.from("reading_progress").upsert(upsertData)
  }

  // --- Selection Marquee Logic ---

  const handleMouseDown = (e: React.MouseEvent) => {
    const target = e.target as HTMLElement
    // Block marquee on interactive elements
    if (target.closest('button, a, input, select, textarea, [role="button"]')) {
      return
    }

    const rect = mainAreaRef.current?.getBoundingClientRect()
    if (!rect) return

    const initialX = e.clientX - rect.left + mainAreaRef.current!.scrollLeft
    const initialY = e.clientY - rect.top + mainAreaRef.current!.scrollTop

    setSelectionMarquee({
      active: true,
      startX: initialX,
      startY: initialY,
      currentX: initialX,
      currentY: initialY,
      initialSelected: new Set(e.ctrlKey || e.metaKey ? selectedBookIds : [])
    })

    // If not holding ctrl/shift, clear existing selection immediately
    if (!e.ctrlKey && !e.metaKey && !e.shiftKey) {
      setSelectedBookIds(new Set())
    }
  }

  const handleMouseMove = useCallback((e: MouseEvent) => {
    if (!selectionMarquee.active || !mainAreaRef.current) return

    const rect = mainAreaRef.current.getBoundingClientRect()
    const currentX = e.clientX - rect.left + mainAreaRef.current.scrollLeft
    const currentY = e.clientY - rect.top + mainAreaRef.current.scrollTop

    setSelectionMarquee(prev => ({ ...prev, currentX, currentY }))

    // Calculate intersection
    const marqueeLeft = Math.min(selectionMarquee.startX, currentX)
    const marqueeTop = Math.min(selectionMarquee.startY, currentY)
    const marqueeRight = Math.max(selectionMarquee.startX, currentX)
    const marqueeBottom = Math.max(selectionMarquee.startY, currentY)

    const cards = mainAreaRef.current.querySelectorAll('.book-card-item')
    const newSelectedInMarquee = new Set<string>(selectionMarquee.initialSelected)

    cards.forEach(card => {
      const cardRect = (card as HTMLElement).getBoundingClientRect()
      const relativeCardLeft = cardRect.left - rect.left + mainAreaRef.current!.scrollLeft
      const relativeCardTop = cardRect.top - rect.top + mainAreaRef.current!.scrollTop
      const relativeCardRight = relativeCardLeft + cardRect.width
      const relativeCardBottom = relativeCardTop + cardRect.height

      const isIntersecting = !(
        relativeCardRight < marqueeLeft ||
        relativeCardLeft > marqueeRight ||
        relativeCardBottom < marqueeTop ||
        relativeCardTop > marqueeBottom
      )

      if (isIntersecting) {
        const bookId = card.getAttribute('data-book-id')
        if (bookId) newSelectedInMarquee.add(bookId)
      }
    })

    setSelectedBookIds(newSelectedInMarquee)
  }, [selectionMarquee])

  const handleMouseUp = useCallback(() => {
    setSelectionMarquee(prev => ({ ...prev, active: false }))
  }, [])

  useEffect(() => {
    if (selectionMarquee.active) {
      window.addEventListener('mousemove', handleMouseMove)
      window.addEventListener('mouseup', handleMouseUp)
    } else {
      window.removeEventListener('mousemove', handleMouseMove)
      window.removeEventListener('mouseup', handleMouseUp)
    }
    return () => {
      window.removeEventListener('mousemove', handleMouseMove)
      window.removeEventListener('mouseup', handleMouseUp)
    }
  }, [selectionMarquee.active, handleMouseMove, handleMouseUp])

  const handleBookClick = (e: React.MouseEvent, bookId: string) => {
    // If in selection mode or explicitly modifying selection
    if (isSelectionMode || e.ctrlKey || e.metaKey || e.shiftKey) {
      e.preventDefault()
      e.stopPropagation()

      const newSelected = new Set(selectedBookIds)

      if (e.shiftKey && lastSelectedId) {
        const displayedIds = displayedBooks.map((b: any) => b.id)
        const start = displayedIds.indexOf(lastSelectedId)
        const end = displayedIds.indexOf(bookId)

        if (start !== -1 && end !== -1) {
          const low = Math.min(start, end)
          const high = Math.max(start, end)
          for (let i = low; i <= high; i++) {
            newSelected.add(displayedIds[i])
          }
        }
      } else {
        if (newSelected.has(bookId)) {
          newSelected.delete(bookId)
        } else {
          newSelected.add(bookId)
          setLastSelectedId(bookId)
        }
      }
      setSelectedBookIds(newSelected)
    }
  }

  const handleFileUpload = async (file: File) => {
    setIsUploading(true)
    setUploadStatus("Обработка...")

    try {
      let bookData: any = null

      if (isFB2File(file.name)) {
        const content = await file.text()
        bookData = parseFB2(content)
      } else if (isEPUBFile(file.name)) {
        bookData = await parseEPUB(file)
      } else if (isPDFFile(file.name)) {
        bookData = await parsePDF(file)
      } else if (file.type === "text/plain" || file.name.endsWith(".txt")) {
        const content = await file.text()
        bookData = {
          title: file.name.replace(/\.[^/.]+$/, ""),
          author: "Неизвестный",
          content: content,
          chapters: [{ title: "Начало", content: content }]
        }
      }

      if (bookData) {
        setUploadStatus("Сохранение...")

        // Calculate total pages (approx)
        const totalPages = bookData.chapters.reduce((acc: number, ch: any) => {
          return acc + Math.ceil(ch.content.split(/\s+/).length / 250)
        }, 0)

        const { data: newBook, error } = await supabase
          .from("books")
          .insert({
            user_id: userId,
            title: bookData.title,
            author: bookData.author,
            cover_url: bookData.cover,
            chapters: bookData.chapters,
            total_pages: totalPages,
          })
          .select()
          .single()

        if (error) throw error
        if (newBook) {
          // Save images to IndexedDB (Universal Reader Approach)
          if (bookData.images && (bookData.images instanceof Map || typeof bookData.images === 'object') &&
            ((bookData.images instanceof Map && bookData.images.size > 0) || Object.keys(bookData.images).length > 0)) {
            const { saveBookImages } = await import("@/lib/db")
            await saveBookImages(newBook.id, bookData.images)
            console.log(`[LibraryView] Saved images to IndexedDB for book ${newBook.id}`)
          }


          setBooks(prev => [newBook, ...prev])
          setUploadStatus("Готово!")
          setView("recent_added")
          setSelectedAuthor(null)
          setLibrarySearchQuery("")
          setTimeout(() => setUploadStatus(""), 2000)
        }
      }
    } catch (err: any) {
      console.error("Upload failed:", err?.message || "Unknown error")
      alert(`Ошибка при загрузке: ${err?.message || "Неизвестная ошибка"}`)
    } finally {
      setIsUploading(false)
    }
  }

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault()
    e.stopPropagation()
    setIsDragging(true)
  }

  const handleDragLeave = (e: React.DragEvent) => {
    e.preventDefault()
    e.stopPropagation()
    setIsDragging(false)
  }

  const handleDrop = async (e: React.DragEvent) => {
    e.preventDefault()
    e.stopPropagation()
    setIsDragging(false)

    const files = Array.from(e.dataTransfer.files)
    if (files.length > 0) {
      for (const file of files) {
        if (isFB2File(file.name) || isEPUBFile(file.name) || isPDFFile(file.name) || file.type === "text/plain" || file.name.endsWith(".txt")) {
          await handleFileUpload(file)
        }
      }
    }
  }

  const SidebarItem = ({ id, label, icon: Icon, active, hasArrow }: any) => (
    <button
      onClick={() => {
        if (id === "authors") {
          setView("authors")
          setSelectedAuthor(null)
        } else if (id === "search") {
          router.push("/search")
        } else {
          setView(id)
          setSelectedAuthor(null)
        }
        setIsSidebarOpen(false)
        setSelectedBookIds(new Set())
      }}
      className={`w-full text-left px-4 py-2.5 text-sm flex items-center justify-between group transition-all duration-300 rounded-xl mb-0.5 ${active ? "bg-blue-600/10 text-blue-400 font-semibold" : "text-white/50 hover:bg-white/5 hover:text-white"
        }`}
    >
      <div className="flex items-center gap-3 overflow-hidden">
        <Icon className={`w-4 h-4 shrink-0 ${active ? "text-primary" : ""}`} />
        <span className="truncate">{label}</span>
      </div>
      {hasArrow && <ChevronLeft className="w-3 h-3 rotate-180 opacity-50" />}
    </button>
  )

  // Unified render function for book items to simplify grouping/listing
  const renderBook = (book: any) => {
    const progress = book.reading_progress?.[0]
    const progressPercent = progress ? Math.round((progress.current_page / book.total_pages) * 100) : 0
    const isSelected = selectedBookIds.has(book.id)

    if (viewMode === 'list') {
      return (
        <div
          key={book.id}
          data-book-id={book.id}
          className={`book-card-item group relative flex items-center gap-4 p-2 rounded-xl border transition-all cursor-pointer ${isSelected ? 'bg-blue-500/10 border-blue-500/30' : 'bg-white/5 border-white/5 hover:bg-white/8 hover:border-white/10'}`}
          onClick={(e) => handleBookClick(e, book.id)}
        >
          <div className="w-12 h-16 rounded-lg overflow-hidden shrink-0 border border-white/10">
            {book.cover_url ? (
              <img
                src={book.cover_url}
                alt={`Обложка книги ${book.title}`}
                width={48}
                height={64}
                className="w-full h-full object-cover"
                decoding="async"
              />
            ) : (
              <div className="w-full h-full bg-white/5 flex items-center justify-center">
                <BookOpen className="w-4 h-4 text-white/20" />
              </div>
            )}
          </div>
          <div className="flex-1 min-w-0">
            <p className="text-sm font-bold text-white truncate">{book.title}</p>
            <p className="text-[10px] text-white/40 uppercase tracking-widest">{book.author || "Автор неизвестен"}</p>
          </div>
          <div className="flex items-center gap-6 px-4">
            {progress && (
              <div className="flex items-center gap-2">
                <div className="w-24 h-1 bg-white/5 rounded-full overflow-hidden">
                  <div className="h-full bg-blue-500" style={{ width: `${progressPercent}%` }} />
                </div>
                <span className="text-[10px] font-bold text-blue-400">{progressPercent}%</span>
              </div>
            )}
            <Button
              id={`delete-book-${book.id}`}
              variant="ghost"
              size="icon"
              className="h-8 w-8 text-white/20 hover:text-red-400 opacity-0 group-hover:opacity-100 transition-all"
              onClick={(e) => { e.stopPropagation(); handleDelete(book.id); }}
              aria-label={`Удалить книгу ${book.title}`}
            >
              <Trash2 className="w-4 h-4" />
            </Button>
          </div>
        </div>
      )
    }

    return (
      <div key={book.id} data-book-id={book.id} className="book-card-item relative group flex flex-col gap-4 animate-in fade-in zoom-in-95 duration-500">
        <div className={`
           relative aspect-2/3 w-full shadow-[0_16px_32px_-12px_rgba(0,0,0,0.5)] transition-all duration-300 rounded-lg overflow-hidden border 
           ${isSelected
            ? "border-blue-500 ring-2 ring-blue-500/50 scale-95"
            : "border-white/5 group-hover:border-blue-500/30 group-hover:-translate-y-2 group-hover:shadow-[0_24px_48px_-12px_rgba(0,0,0,0.8)]"
          }
           `}>

          {/* Selection Checkbox Overlay */}
          <div
            className={`absolute top-2 left-2 z-20 cursor-pointer p-1 rounded-full backdrop-blur-md transition-all duration-200
              ${isSelected ? "bg-blue-500 text-white opacity-100 scale-100" : "bg-black/40 text-transparent opacity-0 group-hover:opacity-100 scale-90 hover:bg-black/60 hover:text-white/20"}
           `}
            onClick={(e) => {
              e.preventDefault();
              e.stopPropagation();
              const newSelected = new Set(selectedBookIds);
              if (newSelected.has(book.id)) {
                newSelected.delete(book.id);
              } else {
                newSelected.add(book.id);
                setLastSelectedId(book.id);
              }
              setSelectedBookIds(newSelected);
            }}
          >
            <div className={`w-5 h-5 rounded-full border-2 border-current flex items-center justify-center ${isSelected ? "border-white" : "border-white/50"}`}>
              {isSelected && <div className="w-2.5 h-2.5 rounded-full bg-white" />}
            </div>
          </div>

          <div
            onClick={(e) => {
              if (isSelectionMode) {
                handleBookClick(e, book.id)
              }
            }}
            className="contents"
          >
            {(!isSelectionMode) ? (
              <Link href={`/read?book=${book.id}`} className="absolute inset-0 z-0">
                {book.cover_url ? (
                  <img
                    src={book.cover_url}
                    alt={`${book.title} cover`}
                    width={200}
                    height={300}
                    className="w-full h-full object-cover brightness-90 group-hover:brightness-110 transition-all duration-700"
                    decoding="async"
                    onError={(e) => {
                      (e.target as HTMLImageElement).style.display = 'none';
                      const parent = (e.target as HTMLImageElement).parentElement;
                      if (parent) {
                        const fallback = document.createElement('div');
                        fallback.className = "w-full h-full bg-linear-to-br from-[#1c1c1e] to-[#2c2c2e] flex flex-col p-6 items-center text-center justify-center";
                        fallback.innerHTML = `<svg class="w-10 h-10 text-white/5 mb-4" xmlns="http://www.w3.org/1999/xlink" viewBox="0 0 24 24"><path fill="currentColor" d="M19,2L14,6.5V17.5L19,13V2M6.5,5C4.55,5 2.45,5.4 1,6.5V21C2.45,19.9 4.55,19.5 6.5,19.5C8.45,19.5 10.55,19.9 12,21V6.5C10.55,5.4 8.45,5 6.5,5Z"/></svg><p class="text-[13px] text-white/30 font-serif leading-tight line-clamp-4">${JSON.stringify(book.title)}</p>`;
                        parent.appendChild(fallback);
                      }
                    }}
                  />
                ) : (
                  <div className="w-full h-full bg-linear-to-br from-[#1c1c1e] to-[#2c2c2e] flex flex-col p-6 items-center text-center justify-center">
                    <BookOpen className="w-10 h-10 text-white/5 mb-4 group-hover:text-blue-500/10 transition-colors" />
                    <p className="text-[13px] text-white/30 font-serif leading-tight line-clamp-4">{book.title}</p>
                  </div>
                )}
              </Link>
            ) : (
              <div className="absolute inset-0 z-0 cursor-pointer">
                {book.cover_url ? (
                  <img
                    src={book.cover_url}
                    alt={`${book.title} cover`}
                    width={200}
                    height={300}
                    className="w-full h-full object-cover brightness-90"
                    decoding="async"
                    onError={(e) => {
                      (e.target as HTMLImageElement).style.display = 'none';
                      const parent = (e.target as HTMLImageElement).parentElement;
                      if (parent) {
                        const fallback = document.createElement('div');
                        fallback.className = "w-full h-full bg-linear-to-br from-[#1c1c1e] to-[#2c2c2e] flex flex-col p-6 items-center text-center justify-center";
                        fallback.innerHTML = `<svg class="w-10 h-10 text-white/5 mb-4" xmlns="http://www.w3.org/1999/xlink" viewBox="0 0 24 24"><path fill="currentColor" d="M19,2L14,6.5V17.5L19,13V2M6.5,5C4.55,5 2.45,5.4 1,6.5V21C2.45,19.9 4.55,19.5 6.5,19.5C8.45,19.5 10.55,19.9 12,21V6.5C10.55,5.4 8.45,5 6.5,5Z"/></svg><p class="text-[13px] text-white/30 font-serif leading-tight line-clamp-4">${JSON.stringify(book.title)}</p>`;
                        parent.appendChild(fallback);
                      }
                    }}
                  />
                ) : (
                  <div className="w-full h-full bg-linear-to-br from-[#1c1c1e] to-[#2c2c2e] flex flex-col p-6 items-center text-center justify-center">
                    <BookOpen className="w-10 h-10 text-white/5 mb-4" />
                    <p className="text-[13px] text-white/30 font-serif leading-tight line-clamp-4">{book.title}</p>
                  </div>
                )}
                <div className={`absolute inset-0 bg-blue-500/20 transition-opacity duration-200 ${isSelected ? "opacity-100" : "opacity-0"}`} />
              </div>
            )}
          </div>

          {/* Hover Actions (Only show if NOT in selection mode) */}
          {!isSelectionMode && (
            <>
              <div className="absolute inset-0 bg-blue-500/20 opacity-0 group-hover:opacity-100 transition-opacity duration-500 flex items-center justify-center pointer-events-none">
                <div className="bg-white text-black p-3 rounded-2xl shadow-2xl scale-75 group-hover:scale-100 transition-transform duration-500">
                  <Play className="w-5 h-5 fill-current" />
                </div>
              </div>

              <button
                id={`delete-btn-grid-${book.id}`}
                className="absolute top-3 right-3 p-2 bg-black/60 hover:bg-red-500 backdrop-blur-md rounded-xl transition-all opacity-0 group-hover:opacity-100 text-white z-10 translate-y-2 group-hover:translate-y-0"
                onClick={(e) => {
                  e.preventDefault()
                  e.stopPropagation()
                  handleDelete(book.id)
                }}
                aria-label={`Удалить книгу ${book.title}`}
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </>
          )}

          {/* Circular Progress Indicator */}
          {progress && progressPercent > 0 && (
            <div className="absolute top-2 right-2 z-20 pointer-events-none group-hover:scale-110 transition-transform duration-500">
              <div className="relative flex items-center justify-center p-1.5 rounded-full bg-black/40 backdrop-blur-md border border-white/10 shadow-lg">
                <svg className="w-8 h-8 -rotate-90 transform">
                  <circle
                    className="text-white/10"
                    strokeWidth="3"
                    stroke="currentColor"
                    fill="transparent"
                    r="14"
                    cx="16"
                    cy="16"
                  />
                  <circle
                    className="text-blue-500 transition-all duration-1000 ease-out drop-shadow-[0_0_8px_rgba(59,130,246,0.6)]"
                    strokeWidth="3"
                    strokeDasharray={2 * Math.PI * 14}
                    strokeDashoffset={2 * Math.PI * 14 * (1 - progressPercent / 100)}
                    strokeLinecap="round"
                    stroke="currentColor"
                    fill="transparent"
                    r="14"
                    cx="16"
                    cy="16"
                  />
                </svg>
                <div className="absolute inset-0 flex items-center justify-center">
                  <span className="text-[8px] font-black text-white/90">{progressPercent}%</span>
                </div>
              </div>
            </div>
          )}
        </div>

        <div className="space-y-1 px-1">
          <div className="cursor-pointer" onClick={(e) => isSelectionMode ? handleBookClick(e, book.id) : null}>
            {isSelectionMode ? (
              <p className={`text-[13px] lg:text-[15px] font-bold leading-tight line-clamp-2 transition-all duration-300 ${isSelected ? "text-blue-400 drop-shadow-[0_0_8px_rgba(59,130,246,0.3)]" : "text-white/90"}`}>
                {book.title}
              </p>
            ) : (
              <Link href={`/read?book=${book.id}`}>
                <p className="text-[13px] lg:text-[15px] font-bold text-white/90 leading-tight line-clamp-2 group-hover:text-blue-400 transition-all duration-300">
                  {book.title}
                </p>
              </Link>
            )}
            <p className={`text-[11px] uppercase tracking-widest font-medium truncate transition-colors duration-300 ${isSelected ? "text-blue-400/60" : "text-white/30"}`}>{book.author || "Неизвестный автор"}</p>
          </div>
        </div>
      </div>
    )
  }

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Escape') {
      setSelectedBookIds(new Set())
    }
    if ((e.ctrlKey || e.metaKey) && e.key === 'a') {
      e.preventDefault()
      handleSelectAll()
    }
  }

  return (
    <div
      className={`flex h-screen bg-[#0a0a0b] text-white overflow-hidden font-sans transition-all duration-300 ${selectionMarquee.active || isSelectionMode ? "select-none" : "selection:bg-blue-500/30"}`}
      onKeyDown={handleKeyDown}
      tabIndex={0}
    >
      {/* Mobile Overlay */}
      {isSidebarOpen && (
        <div
          className="fixed inset-0 bg-black/60 backdrop-blur-sm z-40 lg:hidden"
          onClick={() => setIsSidebarOpen(false)}
        />
      )}

      {/* Sidebar */}
      <aside className={`
        fixed inset-y-0 left-0 w-64 z-50 bg-black/40 border-r border-white/5 flex flex-col backdrop-blur-3xl transition-transform duration-300 lg:relative lg:translate-x-0
        ${isSidebarOpen ? "translate-x-0" : "-translate-x-full"}
      `}>
        <div className="p-6 mb-2 flex items-center gap-3">
          <div className="w-8 h-8 rounded-xl bg-blue-500 flex items-center justify-center shadow-[0_0_20px_rgba(59,130,246,0.5)]">
            <BookOpen className="w-5 h-5 text-white" />
          </div>
          <span className="font-bold tracking-tight text-lg text-white">ActiveReader</span>
        </div>

        <nav className="flex-1 overflow-y-auto px-3 py-2 scrollbar-none">
          <div className="space-y-1 mb-6">
            <SidebarItem id="recent_added" label="Недавно добавленные" icon={Clock} active={view === "recent_added"} />
            <SidebarItem id="recent_opened" label="Недавно открытые" icon={BookOpen} active={view === "recent_opened"} />
            <SidebarItem id="stats" label="Статистика" icon={BarChart3} active={view === "stats"} />
            <SidebarItem id="books" label="Все книги" icon={BookMarked} active={view === "books" && !selectedAuthor} />
          </div>

          <div className="px-4 mb-2">
            <span className="text-[10px] font-bold uppercase tracking-widest text-white/30">Категории</span>
          </div>
          <div className="space-y-1">
            <SidebarItem id="authors" label="Авторы" icon={User} active={view === "authors" || selectedAuthor} hasArrow />
            <SidebarItem id="search" label="Сетевые каталоги" icon={Search} hasArrow />
            <SidebarItem id="bookmarks" label="Закладки" icon={BookMarked} />
          </div>
        </nav>

        <div className="p-4 border-t border-white/5 space-y-2">
          <Button
            variant="ghost"
            size="sm"
            className="w-full justify-start text-muted-foreground hover:text-white"
            onClick={() => setIsSettingsOpen(true)}
          >
            <Settings className="w-4 h-4 mr-2" />
            {t.settings}
          </Button>
          <Button variant="ghost" size="sm" className="w-full justify-start text-white/40 hover:text-red-400 hover:bg-red-400/10 transition-all rounded-xl h-10 px-4" onClick={handleLogout}>
            <LogOut className="w-4 h-4 mr-3" />
            {t.logout}
          </Button>
        </div>
      </aside>

      {/* Main Content */}
      <div className="flex-1 flex flex-col min-w-0 bg-[#1e1e1e]">
        {/* Top Toolbar */}
        <header className="h-24 border-b border-white/5 flex flex-col bg-black/20 backdrop-blur-md shrink-0">
          {/* Top Row: Search & Actions */}
          <div className="h-12 flex items-center justify-between px-4 lg:px-6 border-b border-white/5">
            <div className="flex items-center gap-2">
              <Button
                variant="ghost"
                size="icon"
                className="h-9 w-9 text-white/40 hover:text-white lg:hidden"
                onClick={() => setIsSidebarOpen(true)}
              >
                <LayoutGrid className="w-5 h-5" />
              </Button>
              <Button variant="ghost" size="icon" className="hidden sm:inline-flex h-9 w-9 text-white/40 hover:text-white hover:bg-white/5 rounded-xl transition-all" onClick={() => router.back()}>
                <ChevronLeft className="w-5 h-5" />
              </Button>
              <div className="h-4 w-px bg-white/10 mx-1" />
              <Button variant="ghost" size="icon" className="h-9 w-9 text-white/40 hover:text-white hover:bg-white/5 rounded-xl transition-all" onClick={() => router.refresh()}>
                <Clock className="w-4 h-4" />
              </Button>
            </div>

            <div className="flex items-center gap-2 lg:gap-4">
              <div className="relative group hidden md:block">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-white/20 group-focus-within:text-blue-400 transition-colors" />
                <input
                  type="text"
                  placeholder={t.searchPlaceholder}
                  className="bg-white/5 border border-white/10 rounded-xl pl-10 pr-4 py-2 text-sm text-white focus:outline-none focus:border-blue-500/50 w-40 lg:w-72 transition-all hover:bg-white/8"
                  value={librarySearchQuery}
                  onChange={(e) => setLibrarySearchQuery(e.target.value)}
                />
              </div>

              <input
                id="sidebar-file-input"
                type="file"
                accept=".txt,.fb2,.epub,.pdf"
                className="hidden"
                onChange={(e) => {
                  const file = e.target.files?.[0]
                  if (file) handleFileUpload(file)
                }}
              />

              <Button
                disabled={isUploading}
                onClick={() => document.getElementById("sidebar-file-input")?.click()}
                className="bg-blue-600 hover:bg-blue-500 text-white border-none shadow-[0_0_20px_rgba(59,130,246,0.3)] h-8 px-3 rounded-lg gap-2 font-semibold transition-all text-xs"
              >
                {isUploading ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Upload className="w-4 h-4" />
                )}
                <span className="hidden sm:inline">{uploadStatus || t.addBook}</span>
              </Button>
            </div>
          </div>

          {/* Bottom Row: File Operations Toolbar */}
          <div className="h-12 flex items-center justify-between px-4 lg:px-6">
            <div className="flex items-center gap-1">
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button variant="ghost" size="sm" className="h-8 gap-2 text-white/60 hover:text-white hover:bg-white/5 rounded-lg px-2 text-xs font-medium">
                    <ListFilter className="w-4 h-4 text-blue-400" />
                    Сортировать
                    <ChevronLeft className="w-3 h-3 rotate-270 opacity-40 ml-1" />
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent className="w-56 bg-[#1c1c1e] border-white/10 text-white rounded-xl shadow-2xl p-1">
                  <DropdownMenuRadioGroup value={sortBy} onValueChange={(val: any) => setSortBy(val)}>
                    <DropdownMenuRadioItem value="title" className="focus:bg-blue-500/10 focus:text-blue-400 rounded-lg">Имя</DropdownMenuRadioItem>
                    <DropdownMenuRadioItem value="date" className="focus:bg-blue-500/10 focus:text-blue-400 rounded-lg">Дата изменения</DropdownMenuRadioItem>
                    <DropdownMenuRadioItem value="author" className="focus:bg-blue-500/10 focus:text-blue-400 rounded-lg">Автор</DropdownMenuRadioItem>
                  </DropdownMenuRadioGroup>
                  <DropdownMenuSeparator className="bg-white/5" />
                  <DropdownMenuRadioGroup value={sortOrder} onValueChange={(val: any) => setSortOrder(val)}>
                    <DropdownMenuRadioItem value="asc" className="focus:bg-blue-500/10 focus:text-blue-400 rounded-lg">
                      <div className="flex items-center gap-2">
                        <SortAsc className="w-3 h-3 opacity-50" />
                        По возрастанию
                      </div>
                    </DropdownMenuRadioItem>
                    <DropdownMenuRadioItem value="desc" className="focus:bg-blue-500/10 focus:text-blue-400 rounded-lg">
                      <div className="flex items-center gap-2">
                        <SortDesc className="w-3 h-3 opacity-50" />
                        По убыванию
                      </div>
                    </DropdownMenuRadioItem>
                  </DropdownMenuRadioGroup>
                </DropdownMenuContent>
              </DropdownMenu>

              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button variant="ghost" size="sm" className="h-8 gap-2 text-white/60 hover:text-white hover:bg-white/5 rounded-lg px-2 text-xs font-medium">
                    <LayoutGrid className="w-4 h-4 text-blue-400" />
                    Просмотреть
                    <ChevronLeft className="w-3 h-3 rotate-270 opacity-40 ml-1" />
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent className="w-56 bg-[#1c1c1e] border-white/10 text-white rounded-xl shadow-2xl p-1">
                  <DropdownMenuLabel className="text-[10px] uppercase tracking-widest text-white/30 px-2 py-1.5 font-bold">Режим отображения</DropdownMenuLabel>
                  <DropdownMenuRadioGroup value={viewMode} onValueChange={(val: any) => setViewMode(val)}>
                    <DropdownMenuRadioItem value="grid" className="focus:bg-blue-500/10 focus:text-blue-400 rounded-lg">
                      <LayoutGrid className="w-4 h-4 mr-2 opacity-50" />
                      Значки
                    </DropdownMenuRadioItem>
                    <DropdownMenuRadioItem value="list" className="focus:bg-blue-500/10 focus:text-blue-400 rounded-lg">
                      <List className="w-4 h-4 mr-2 opacity-50" />
                      Список
                    </DropdownMenuRadioItem>
                  </DropdownMenuRadioGroup>

                  <DropdownMenuSeparator className="bg-white/5" />
                  <DropdownMenuLabel className="text-[10px] uppercase tracking-widest text-white/30 px-2 py-1.5 font-bold">Размер значков</DropdownMenuLabel>
                  <DropdownMenuRadioGroup value={gridSize} onValueChange={(val: any) => setGridSize(val)}>
                    <DropdownMenuRadioItem value="huge" className="focus:bg-blue-500/10 focus:text-blue-400 rounded-lg">
                      <Maximize className="w-4 h-4 mr-2 opacity-50" />
                      Огромные значки
                    </DropdownMenuRadioItem>
                    <DropdownMenuRadioItem value="large" className="focus:bg-blue-500/10 focus:text-blue-400 rounded-lg">
                      <Square className="w-4 h-4 mr-2 opacity-50" />
                      Крупные значки
                    </DropdownMenuRadioItem>
                    <DropdownMenuRadioItem value="medium" className="focus:bg-blue-500/10 focus:text-blue-400 rounded-lg">
                      <LayoutGrid className="w-4 h-4 mr-2 opacity-50" />
                      Обычные значки
                    </DropdownMenuRadioItem>
                    <DropdownMenuRadioItem value="small" className="focus:bg-blue-500/10 focus:text-blue-400 rounded-lg">
                      <ListFilter className="w-4 h-4 mr-2 opacity-50" />
                      Мелкие значки
                    </DropdownMenuRadioItem>
                  </DropdownMenuRadioGroup>
                </DropdownMenuContent>
              </DropdownMenu>
            </div>

            <div className="flex items-center gap-1">
              <Button
                variant="ghost"
                size="sm"
                onClick={() => setShowDetails(!showDetails)}
                className={`h-8 gap-2 rounded-lg px-3 text-xs font-medium transition-all ${showDetails ? 'text-blue-400 bg-blue-500/10' : 'text-white/60 hover:text-white hover:bg-white/5'}`}
              >
                <Info className="w-4 h-4" />
                <span className="hidden lg:inline">Сведения</span>
              </Button>
            </div>
          </div>
        </header>

        {/* Content Area */}
        <main
          ref={mainAreaRef}
          className={`flex-1 overflow-y-auto p-6 scrollbar-thin scrollbar-thumb-[#333] scrollbar-track-transparent relative selectable-area ${selectionMarquee.active ? "cursor-crosshair" : ""}`}
          onDragOver={handleDragOver}
          onDragLeave={handleDragLeave}
          onDrop={handleDrop}
          onMouseDown={handleMouseDown}
        >
          <ContextMenu>
            <ContextMenuTrigger className="min-h-full w-full block">
              {/* Marquee UI */}
              {selectionMarquee.active && (
                <div
                  className="absolute border border-blue-500/50 bg-blue-500/10 z-50 pointer-events-none rounded-sm backdrop-blur-[0.5px] shadow-[0_0_15px_rgba(59,130,246,0.2)]"
                  style={{
                    left: Math.min(selectionMarquee.startX, selectionMarquee.currentX),
                    top: Math.min(selectionMarquee.startY, selectionMarquee.currentY),
                    width: Math.abs(selectionMarquee.startX - selectionMarquee.currentX),
                    height: Math.abs(selectionMarquee.startY - selectionMarquee.currentY),
                  }}
                />
              )}

              {isDragging && (
                <div className="absolute inset-0 z-50 bg-blue-600/10 border-2 border-dashed border-blue-500/50 flex flex-col items-center justify-center backdrop-blur-[2px] pointer-events-none">
                  <div className="bg-[#252526] p-8 rounded-2xl shadow-2xl flex flex-col items-center gap-4 animate-in zoom-in duration-200">
                    <div className="w-16 h-16 rounded-full bg-blue-500/20 flex items-center justify-center">
                      <Upload className="w-8 h-8 text-blue-400 animate-bounce" />
                    </div>
                    <div className="text-center">
                      <p className="text-lg font-medium text-white">Перенесите файлы сюда</p>
                      <p className="text-sm text-gray-400">FB2, EPUB, PDF или TXT</p>
                    </div>
                  </div>
                </div>
              )}

              <div className="p-4 lg:p-8 max-w-(--breakpoint-2xl) mx-auto">
                {/* Header Section */}
                <div className="mb-6 lg:mb-10 animate-in fade-in slide-in-from-top-4 duration-700">
                  <div className="flex items-center gap-2 text-[10px] font-bold uppercase tracking-[0.2em] text-blue-500/60 mb-2">
                    <span className="w-8 h-px bg-blue-500/30" />
                    {view === "stats" ? "Аналитика" : "Моя полка"}
                  </div>
                  <div className="flex items-center justify-between">
                    <h1 className="text-2xl lg:text-4xl font-bold tracking-tight text-white mb-2">
                      {view === "stats" ? "Ваш прогресс" :
                        view === "authors" ? "Ваши авторы" : selectedAuthor ? selectedAuthor :
                          view === "recent_added" ? "Недавно добавленные" :
                            view === "recent_opened" ? "Вы читали" : "Библиотека"}
                    </h1>

                    {isSelectionMode && (
                      <div className="animate-in fade-in bg-blue-500/10 px-3 py-1 rounded-full border border-blue-500/20 text-xs font-bold text-blue-400">
                        Выбрано: {selectedBookIds.size}
                      </div>
                    )}
                  </div>
                  <p className="text-white/40 text-xs lg:text-sm max-w-lg leading-relaxed">
                    {view === "stats" ? "Статистика чтения за всё время участия в проекте." : `${displayedBooks.length} ${displayedBooks.length === 1 ? 'книга' : 'книг'} доступно.`}
                  </p>
                </div>

                {books.length === 0 ? (
                  <EmptyState type="no_books" />
                ) : displayedBooks.length === 0 ? (
                  <EmptyState type="no_results" />
                ) : view === "stats" ? (
                  <StatsDashboard books={books} onClose={() => setView("books")} />
                ) : view === "authors" && !selectedAuthor ? (
                  <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-4">
                    {authors.map((author: any) => {
                      const count = books.filter((b: any) => (b.author || "Неизвестный автор") === author).length
                      return (
                        <div
                          key={author}
                          className="group p-4 bg-[#252526] border border-[#333] rounded-lg hover:border-blue-500/50 hover:bg-[#2a2a2c] cursor-pointer transition-all"
                          onClick={() => setSelectedAuthor(author)}
                        >
                          <div className="flex flex-col items-center text-center gap-3">
                            <div className="w-16 h-16 rounded-full bg-[#333] flex items-center justify-center text-gray-400 group-hover:text-blue-400 transition-colors">
                              <User className="w-8 h-8" />
                            </div>
                            <div>
                              <h3 className="font-medium text-gray-200 line-clamp-1 group-hover:text-blue-400">{author}</h3>
                              <p className="text-xs text-gray-500">{count} книг</p>
                            </div>
                          </div>
                        </div>
                      )
                    })}
                  </div>
                ) : (
                  <div className={`
                    ${viewMode === 'grid'
                      ? `grid gap-x-4 gap-y-8 lg:gap-x-8 lg:gap-y-12 pb-20 ${gridSize === 'huge' ? 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-3' :
                        gridSize === 'large' ? 'grid-cols-2 sm:grid-cols-3 lg:grid-cols-4' :
                          gridSize === 'small' ? 'grid-cols-4 sm:grid-cols-6 lg:grid-cols-8 xl:grid-cols-10' :
                            'grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6'
                      }`
                      : 'flex flex-col gap-2 pb-20'
                    }
                  `}>
                    {groupBy === 'author' ? (
                      authors.map((author: any) => {
                        const authorBooks = displayedBooks.filter((b: any) => (b.author || "Неизвестный автор") === author)
                        if (authorBooks.length === 0) return null

                        return (
                          <div key={author} className="col-span-full space-y-6">
                            <div className="flex items-center gap-4 py-2">
                              <h2 className="text-sm font-black uppercase tracking-[0.2em] text-white/40">{author}</h2>
                              <div className="h-px bg-white/5 flex-1" />
                              <span className="text-[10px] font-bold text-white/20">{authorBooks.length}</span>
                            </div>
                            <div className={`
                              ${viewMode === 'grid'
                                ? `grid gap-x-4 gap-y-8 lg:gap-x-8 lg:gap-y-12 pb-10 ${gridSize === 'huge' ? 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-3' :
                                  gridSize === 'large' ? 'grid-cols-2 sm:grid-cols-3 lg:grid-cols-4' :
                                    gridSize === 'small' ? 'grid-cols-4 sm:grid-cols-6 lg:grid-cols-8 xl:grid-cols-10' :
                                      'grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6'
                                }`
                                : 'flex flex-col gap-2 pb-10'
                              }
                            `}>
                              {authorBooks.map((book: any) => renderBook(book))}
                            </div>
                          </div>
                        )
                      })
                    ) : (
                      displayedBooks.map((book: any) => renderBook(book))
                    )}
                  </div>
                )}
              </div>
            </ContextMenuTrigger>
            <ContextMenuContent className="w-56 bg-[#18181b] border-white/10 text-white rounded-xl shadow-2xl">
              <ContextMenuRadioGroup value={sortBy} onValueChange={(val: any) => setSortBy(val)}>
                <ContextMenuRadioItem value="title" className="focus:bg-blue-500/10 focus:text-blue-400">
                  Имя
                </ContextMenuRadioItem>
                <ContextMenuRadioItem value="date" className="focus:bg-blue-500/10 focus:text-blue-400">
                  Дата изменения
                </ContextMenuRadioItem>
                <ContextMenuRadioItem value="author" className="focus:bg-blue-500/10 focus:text-blue-400">
                  Автор
                </ContextMenuRadioItem>
              </ContextMenuRadioGroup>

              <ContextMenuSeparator className="bg-white/5" />

              <ContextMenuRadioGroup value={sortOrder} onValueChange={(val: any) => setSortOrder(val)}>
                <ContextMenuRadioItem value="asc" className="focus:bg-blue-500/10 focus:text-blue-400">
                  <div className="flex items-center gap-2">
                    <SortAsc className="w-3 h-3 opacity-50" />
                    По возрастанию
                  </div>
                </ContextMenuRadioItem>
                <ContextMenuRadioItem value="desc" className="focus:bg-blue-500/10 focus:text-blue-400">
                  <div className="flex items-center gap-2">
                    <SortDesc className="w-3 h-3 opacity-50" />
                    По убыванию
                  </div>
                </ContextMenuRadioItem>
              </ContextMenuRadioGroup>

              <ContextMenuSeparator className="bg-white/5" />

              <ContextMenuSub>
                <ContextMenuSubTrigger className="focus:bg-blue-500/10 focus:text-blue-400">Группировать</ContextMenuSubTrigger>
                <ContextMenuSubContent className="bg-[#18181b] border-white/10 text-white rounded-xl shadow-2xl">
                  <ContextMenuRadioGroup value={groupBy} onValueChange={(val: any) => setGroupBy(val)}>
                    <ContextMenuRadioItem value="none" className="focus:bg-blue-500/10 focus:text-blue-400">
                      Нет
                    </ContextMenuRadioItem>
                    <ContextMenuRadioItem value="author" className="focus:bg-blue-500/10 focus:text-blue-400">
                      По автору
                    </ContextMenuRadioItem>
                  </ContextMenuRadioGroup>
                </ContextMenuSubContent>
              </ContextMenuSub>
            </ContextMenuContent>
          </ContextMenu >

        </main >

        {/* Selection Floating Action Bar */}
        {
          isSelectionMode && (
            <div className="fixed bottom-6 left-1/2 -translate-x-1/2 z-50 animate-in slide-in-from-bottom-6 fade-in duration-300">
              <div className="bg-[#1c1c1e] border border-white/10 shadow-3xl rounded-2xl p-2 flex items-center gap-2 pr-4 backdrop-blur-xl">
                <div className="bg-blue-500 px-3 py-1.5 rounded-xl text-xs font-bold text-white shadow-lg shadow-blue-500/20">
                  {selectedBookIds.size}
                </div>
                <div className="w-px h-6 bg-white/10 mx-1" />

                <Button
                  variant="ghost"
                  size="sm"
                  className="text-white hover:bg-white/10 rounded-xl h-9 font-medium"
                  onClick={handleSelectAll}
                >
                  <Users className="w-4 h-4 mr-2 text-white/60" />
                  Все
                </Button>

                <Button
                  variant="ghost"
                  size="sm"
                  className="text-red-400 hover:text-red-300 hover:bg-red-500/10 rounded-xl h-9 font-medium"
                  onClick={handleMassDelete}
                >
                  <Trash2 className="w-4 h-4 mr-2" />
                  Удалить
                </Button>

                <Button
                  variant="ghost"
                  size="sm"
                  className="text-white hover:bg-white/10 rounded-xl h-9 font-medium"
                  onClick={handleMassCopy}
                >
                  <Copy className="w-4 h-4 mr-2 text-white/60" />
                  Копировать
                </Button>

                <Button
                  variant="ghost"
                  size="sm"
                  className="text-blue-400 hover:text-blue-300 hover:bg-blue-500/10 rounded-xl h-9 font-medium"
                  onClick={handleMassMarkRead}
                >
                  <Check className="w-4 h-4 mr-2" />
                  Прочитано
                </Button>

                <div className="w-px h-6 bg-white/10 mx-1" />

                <Button
                  variant="ghost"
                  size="icon"
                  className="text-white/40 hover:text-white hover:bg-white/10 rounded-xl h-9 w-9"
                  onClick={() => setSelectedBookIds(new Set())}
                  title="Отмена"
                >
                  <X className="w-4 h-4" />
                </Button>
              </div>
            </div>
          )
        }
      </div >
    </div >
  )
}
