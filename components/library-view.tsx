"use client"

import { useState } from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { createClient } from "@/lib/supabase/client"
import { SettingsDialog } from "@/components/settings-dialog"
import { Button } from "@/components/ui/button"
import { BookOpen, Plus, Search, Trash2, LogOut, Clock, BookMarked, User, Users, ChevronLeft, Loader2, Upload, Play, BarChart3, Activity } from "lucide-react"
import { StatsDashboard } from "@/components/dashboard/stats-dashboard"
import { parseFB2, isFB2File } from "@/lib/fb2-parser"
import { parseEPUB, isEPUBFile } from "@/lib/epub-parser"
import { parsePDF, isPDFFile } from "@/lib/pdf-parser"
import { Language, translations } from "@/lib/translations"
import { useEffect } from "react"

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
  const [books, setBooks] = useState(initialBooks)
  const [view, setView] = useState<"books" | "authors" | "recent_added" | "recent_opened" | "recent_downloaded" | "stats">("books")
  const [selectedAuthor, setSelectedAuthor] = useState<string | null>(null)
  const [isUploading, setIsUploading] = useState(false)
  const [uploadStatus, setUploadStatus] = useState("")
  const [isDragging, setIsDragging] = useState(false)
  const [librarySearchQuery, setLibrarySearchQuery] = useState("")
  const [isSidebarOpen, setIsSidebarOpen] = useState(false)
  const [language, setLanguage] = useState<Language>("ru")

  const t = translations[language].library

  useEffect(() => {
    const saved = localStorage.getItem("reader_settings")
    if (saved) {
      try {
        const parsed = JSON.parse(saved)
        if (parsed.language) setLanguage(parsed.language)
      } catch (e) {
        console.error("Failed to parse settings", e)
      }
    }
  }, [])

  const router = useRouter()
  const supabase = createClient()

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
            content: bookData.content || bookData.chapters.map((ch: any) => ch.content).join("\n\n"),
            chapters: bookData.chapters,
            total_pages: totalPages,
          })
          .select()
          .single()

        if (error) throw error
        if (newBook) {
          setBooks(prev => [newBook, ...prev])
          setUploadStatus("Готово!")

          // Switch view to ensure the user sees the new book
          setView("recent_added")
          setSelectedAuthor(null)
          setLibrarySearchQuery("")

          setTimeout(() => setUploadStatus(""), 2000)
        }
      }
    } catch (err: any) {
      console.error("Upload error:", err)
      alert(`Ошибка при загрузке: ${err.message || "Неизвестная ошибка"}`)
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
      // Handle first file for now, or multiple if loop
      for (const file of files) {
        if (isFB2File(file.name) || isEPUBFile(file.name) || isPDFFile(file.name) || file.type === "text/plain" || file.name.endsWith(".txt")) {
          await handleFileUpload(file)
        }
      }
    }
  }

  const formatReadTime = (seconds: number) => {
    const hours = Math.floor(seconds / 3600)
    const minutes = Math.floor((seconds % 3600) / 60)
    if (hours > 0) return `${hours}ч ${minutes}м`
    return `${minutes}м`
  }

  const authors = Array.from(new Set(books.map((b) => b.author || "Неизвестный автор"))).sort()



  // Filter and sort books based on active category
  const getFilteredBooks = () => {
    let filtered = [...books]

    // 1. Filter by view/category
    /*
       Note: "authors" view is handled separately in the render.
       Here we handle the list-based filters.
    */
    if (view === "recent_added") {
      filtered.sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime())
    } else if (view === "recent_opened") {
      // Sort by last read time (if available in progress)
      filtered.sort((a, b) => {
        const lastReadA = a.reading_progress?.[0]?.total_read_time || 0
        const lastReadB = b.reading_progress?.[0]?.total_read_time || 0
        // Better proxy: if progress exists, it's "opened".
        // Actually, let's just stick to default or added for now if we don't have last_read_at
        return new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
      })
      filtered = filtered.filter(b => b.reading_progress && b.reading_progress.length > 0)
    }

    // 2. Filter by Author (if selected)
    if (selectedAuthor) {
      filtered = filtered.filter((b) => (b.author || "Неизвестный автор") === selectedAuthor)
    }

    // 3. Filter by Search Query
    if (librarySearchQuery.trim()) {
      const q = librarySearchQuery.toLowerCase()
      filtered = filtered.filter(b =>
        b.title.toLowerCase().includes(q) ||
        (b.author || "").toLowerCase().includes(q)
      )
    }

    return filtered
  }

  const displayedBooks = getFilteredBooks()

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

  return (
    <div className="flex h-screen bg-[#0a0a0b] text-white/90 overflow-hidden font-sans selection:bg-blue-500/30 relative">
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
          <SettingsDialog />
          <Button variant="ghost" size="sm" className="w-full justify-start text-white/40 hover:text-red-400 hover:bg-red-400/10 transition-all rounded-xl h-10 px-4" onClick={handleLogout}>
            <LogOut className="w-4 h-4 mr-3" />
            {t.logout}
          </Button>
        </div>
      </aside>

      {/* Main Content */}
      <div className="flex-1 flex flex-col min-w-0 bg-[#1e1e1e]">
        {/* Top Toolbar */}
        <header className="h-14 border-b border-white/5 flex items-center justify-between px-4 lg:px-6 bg-black/20 backdrop-blur-md shrink-0">
          <div className="flex items-center gap-2">
            <Button
              variant="ghost"
              size="icon"
              className="h-9 w-9 text-white/40 hover:text-white lg:hidden"
              onClick={() => setIsSidebarOpen(true)}
            >
              <Plus className="w-5 h-5 rotate-45" />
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

            <Button
              variant="ghost"
              size="icon"
              className="md:hidden text-white/40"
              onClick={() => {
                const q = prompt("Поиск книг:")
                if (q !== null) setLibrarySearchQuery(q)
              }}
            >
              <Search className="w-5 h-5" />
            </Button>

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
              className="bg-blue-600 hover:bg-blue-500 text-white border-none shadow-[0_0_20px_rgba(59,130,246,0.3)] h-9 px-3 lg:h-10 lg:px-6 rounded-xl gap-2 font-semibold transition-all"
            >
              {isUploading ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Upload className="w-4 h-4" />
              )}
              <span className="hidden sm:inline">{uploadStatus || t.addBook}</span>
            </Button>
          </div>
        </header>

        {/* Content Area */}
        <main
          className="flex-1 overflow-y-auto p-6 scrollbar-thin scrollbar-thumb-[#333] scrollbar-track-transparent relative"
          onDragOver={handleDragOver}
          onDragLeave={handleDragLeave}
          onDrop={handleDrop}
        >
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

          {/* Header Section */}
          <div className="mb-6 lg:mb-10 animate-in fade-in slide-in-from-top-4 duration-700">
            <div className="flex items-center gap-2 text-[10px] font-bold uppercase tracking-[0.2em] text-blue-500/60 mb-2">
              <span className="w-8 h-px bg-blue-500/30" />
              {view === "stats" ? "Аналитика" : "Моя полка"}
            </div>
            <h1 className="text-2xl lg:text-4xl font-bold tracking-tight text-white mb-2">
              {view === "stats" ? "Ваш прогресс" :
                view === "authors" ? "Ваши авторы" : selectedAuthor ? selectedAuthor :
                  view === "recent_added" ? "Недавно добавленные" :
                    view === "recent_opened" ? "Вы читали" : "Библиотека"}
            </h1>
            <p className="text-white/40 text-xs lg:text-sm max-w-lg leading-relaxed">
              {view === "stats" ? "Статистика чтения за всё время участия в проекте." : `${displayedBooks.length} ${displayedBooks.length === 1 ? 'книга' : 'книг'} доступно.`}
            </p>
          </div>

          {view === "stats" ? (
            <StatsDashboard books={books} onClose={() => setView("books")} />
          ) : view === "authors" && !selectedAuthor ? (
            <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-4">
              {authors.map((author) => {
                const count = books.filter((b) => (b.author || "Неизвестный автор") === author).length
                return (
                  <div
                    key={author}
                    className="group p-4 bg-[#252526] border border-[#333] rounded-lg hover:border-blue-500/50 hover:bg-[#2a2a2c] cursor-pointer transition-all"
                    onClick={() => {
                      setSelectedAuthor(author)
                    }}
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
          ) : displayedBooks.length === 0 ? (
            <div className="h-full flex flex-col items-center justify-center text-gray-500">
              <BookOpen className="w-16 h-16 mb-4 opacity-20" />
              <p>Здесь пока ничего нет</p>
              {view === "recent_opened" && <p className="text-sm">Начните читать книгу, чтобы она появилась здесь</p>}
            </div>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-x-4 gap-y-8 lg:gap-x-8 lg:gap-y-12 pb-20">
              {displayedBooks.map((book) => {
                const progress = book.reading_progress?.[0]
                const progressPercent = progress ? Math.round((progress.current_page / book.total_pages) * 100) : 0

                return (
                  <div key={book.id} className="group flex flex-col gap-4 animate-in fade-in zoom-in-95 duration-500">
                    <div className="relative aspect-2/3 w-full shadow-[0_16px_32px_-12px_rgba(0,0,0,0.5)] group-hover:shadow-[0_24px_48px_-12px_rgba(0,0,0,0.8)] transition-all duration-500 group-hover:-translate-y-2 rounded-lg overflow-hidden border border-white/5 group-hover:border-blue-500/30">
                      <Link href={`/read?book=${book.id}`} className="absolute inset-0 z-0">
                        {book.cover_url ? (
                          <img
                            src={book.cover_url}
                            alt={book.title}
                            className="w-full h-full object-cover brightness-90 group-hover:brightness-110 transition-all duration-700"
                          />
                        ) : (
                          <div className="w-full h-full bg-linear-to-br from-[#1c1c1e] to-[#2c2c2e] flex flex-col p-6 items-center text-center justify-center">
                            <BookOpen className="w-10 h-10 text-white/5 mb-4 group-hover:text-blue-500/10 transition-colors" />
                            <p className="text-[13px] text-white/30 font-serif leading-tight line-clamp-4">{book.title}</p>
                          </div>
                        )}

                        <div className="absolute inset-0 bg-blue-500/20 opacity-0 group-hover:opacity-100 transition-opacity duration-500 flex items-center justify-center">
                          <div className="bg-white text-black p-3 rounded-2xl shadow-2xl scale-75 group-hover:scale-100 transition-transform duration-500">
                            <Play className="w-5 h-5 fill-current" />
                          </div>
                        </div>
                      </Link>

                      <button
                        className="absolute top-3 right-3 p-2 bg-black/60 hover:bg-red-500 backdrop-blur-md rounded-xl transition-all opacity-0 group-hover:opacity-100 text-white z-10 translate-y-2 group-hover:translate-y-0"
                        onClick={(e) => {
                          e.preventDefault()
                          e.stopPropagation()
                          handleDelete(book.id)
                        }}
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>

                      {progress && (
                        <div className="absolute bottom-0 left-0 right-0 h-1.5 bg-black/40 backdrop-blur-md">
                          <div className="h-full bg-blue-500 shadow-[0_0_10px_rgba(59,130,246,0.8)] transition-all duration-1000" style={{ width: `${progressPercent}%` }} />
                        </div>
                      )}
                    </div>

                    <div className="space-y-1 px-1">
                      <Link href={`/read?book=${book.id}`}>
                        <h3 className="text-[13px] lg:text-[15px] font-bold text-white/90 leading-tight line-clamp-2 group-hover:text-blue-400 transition-all duration-300">
                          {book.title}
                        </h3>
                      </Link>
                      <p className="text-[9px] lg:text-[11px] font-semibold text-white/30 uppercase tracking-widest truncate">
                        {book.author || "Автор неизвестен"}
                      </p>
                    </div>
                  </div>
                )
              })}
            </div>
          )}
        </main>
      </div >
    </div >
  )
}
