"use client"

import type React from "react"

import { useState } from "react"
import Link from "next/link"
import Image from "next/image"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { BookOpen, Search, Loader2, ArrowLeft, ExternalLink, Download } from "lucide-react"

interface SearchResult {
  id: string
  title: string
  author: string
  year: string
  language: string
  thumbnail?: string
  source: string
  directDownload?: string | null
  links: {
    annas_li: string
    annas_pm: string
    libgen: string
    zlib: string
  }
}

export function BookSearch() {
  const [query, setQuery] = useState("")
  const [results, setResults] = useState<SearchResult[]>([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState("")

  const handleSearch = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!query.trim()) return

    setLoading(true)
    setError("")

    try {
      const res = await fetch(`/api/search-books?q=${encodeURIComponent(query)}`)
      const data = await res.json()

      if (data.error) {
        setError(data.error)
        setResults([])
      } else {
        setResults(data.results || [])
      }
    } catch {
      setError("Ошибка при поиске")
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="max-w-4xl mx-auto p-6">
      {/* Header */}
      <header className="flex items-center gap-4 mb-8">
        <Button asChild variant="ghost" size="icon">
          <Link href="/library">
            <ArrowLeft className="w-5 h-5" />
          </Link>
        </Button>
        <div className="flex items-center gap-2">
          <BookOpen className="w-6 h-6 text-blue-500" />
          <span className="font-serif font-bold text-xl">Глобальный поиск книг</span>
        </div>
      </header>

      {/* Search form */}
      <form onSubmit={handleSearch} className="flex gap-2 mb-6">
        <Input
          type="text"
          placeholder="Название книги или автор..."
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          className="flex-1 h-12 bg-white/5 border-white/10 rounded-xl focus:ring-blue-500/50"
        />
        <Button type="submit" disabled={loading} className="h-12 px-8 bg-blue-600 hover:bg-blue-700 rounded-xl gap-2 font-medium">
          {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Search className="w-4 h-4" />}
          Найти
        </Button>
      </form>

      {/* Info */}
      <div className="text-[10px] lg:text-xs text-white/40 mb-8 p-4 bg-white/5 rounded-xl border border-white/5">
        <p className="flex items-center gap-2">
          <ExternalLink className="w-4 h-4 text-blue-400" />
          Агрегатор надежных источников:
          <span className="text-white/60">Anna's Archive (.li, .pm), LibGen, Z-Library.</span>
        </p>
      </div>

      {error && (
        <div className="p-4 mb-6 bg-red-500/10 border border-red-500/20 text-red-400 rounded-xl text-sm">
          {error}
        </div>
      )}

      {/* Results */}
      <div className="space-y-4">
        {results.map((book) => (
          <div
            key={book.id}
            className="flex flex-col md:flex-row items-center md:items-start gap-6 p-5 bg-white/5 border border-white/5 rounded-2xl hover:bg-white/10 hover:border-white/10 transition-all group"
          >
            {/* Cover */}
            <div className="w-24 h-36 bg-[#1a1a1a] rounded-lg flex items-center justify-center shrink-0 overflow-hidden shadow-2xl border border-white/5 relative">
              {book.thumbnail ? (
                <Image
                  src={book.thumbnail}
                  alt={book.title}
                  width={96}
                  height={144}
                  className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                />
              ) : (
                <BookOpen className="w-8 h-8 text-white/10" />
              )}
              <div className="absolute top-1 right-1 px-1.5 py-0.5 bg-black/60 backdrop-blur-md rounded text-[10px] text-white/60 font-mono">
                {book.source === "Google Books" ? "GB" : "OL"}
              </div>
            </div>

            {/* Meta */}
            <div className="flex-1 min-w-0 flex flex-col justify-center text-center md:text-left">
              <h3 className="text-lg font-semibold text-white/90 leading-tight mb-1 group-hover:text-blue-400 transition-colors">{book.title}</h3>
              <p className="text-sm text-white/50 mb-3">{book.author}</p>

              <div className="flex flex-wrap justify-center md:justify-start items-center gap-2 text-xs text-white/30 mb-4">
                <span className="px-2 py-0.5 bg-white/5 rounded">{book.year}</span>
                <span>•</span>
                <span className="px-2 py-0.5 bg-white/5 rounded">{book.language}</span>
              </div>

              {/* Download Links Panel */}
              <div className="flex flex-wrap justify-center md:justify-start gap-2 pt-2">
                {book.directDownload && (
                  <Button asChild variant="default" size="sm" className="h-9 px-4 rounded-lg bg-green-600 hover:bg-green-700 text-white transition-all font-bold shadow-lg shadow-green-500/20">
                    <a href={book.directDownload} target="_blank" rel="noopener noreferrer" className="flex items-center gap-2">
                      <Download className="w-3.5 h-3.5" />
                      Скачать (Быстро)
                    </a>
                  </Button>
                )}
                <Button asChild variant="outline" size="sm" className="h-9 px-4 rounded-lg bg-blue-500/10 border-blue-500/20 text-blue-400 hover:bg-blue-500/20 transition-all font-medium">
                  <a href={book.links.annas_li} target="_blank" rel="noopener noreferrer" className="flex items-center gap-2">
                    <ExternalLink className="w-3.5 h-3.5" />
                    Archive (.li)
                  </a>
                </Button>
                <Button asChild variant="outline" size="sm" className="h-9 px-4 rounded-lg bg-blue-500/10 border-blue-500/20 text-blue-400 hover:bg-blue-500/20 transition-all font-medium">
                  <a href={book.links.annas_pm} target="_blank" rel="noopener noreferrer" className="flex items-center gap-2">
                    <ExternalLink className="w-3.5 h-3.5" />
                    Archive (.pm)
                  </a>
                </Button>
                <Button asChild variant="outline" size="sm" className="h-9 px-4 rounded-lg bg-emerald-500/10 border-emerald-500/20 text-emerald-400 hover:bg-emerald-500/20 transition-all font-medium">
                  <a href={book.links.libgen} target="_blank" rel="noopener noreferrer" className="flex items-center gap-2">
                    <ExternalLink className="w-3.5 h-3.5" />
                    LibGen
                  </a>
                </Button>
                <Button asChild variant="outline" size="sm" className="h-9 px-4 rounded-lg bg-purple-500/10 border-purple-500/20 text-purple-400 hover:bg-purple-500/20 transition-all font-medium">
                  <a href={book.links.zlib} target="_blank" rel="noopener noreferrer" className="flex items-center gap-2">
                    <ExternalLink className="w-3.5 h-3.5" />
                    Z-Lib
                  </a>
                </Button>
              </div>

              {!book.directDownload && (
                <p className="text-[10px] text-white/20 mt-3 md:text-left text-center italic">
                  * Попробуйте Archive или LibGen, если основная ссылка не открывается. Может потребоваться VPN.
                </p>
              )}
            </div>
          </div>
        ))}
      </div>

      {results.length === 0 && !loading && query && !error && (
        <div className="flex flex-col items-center justify-center py-20 text-white/20">
          <Search className="w-12 h-12 mb-4 opacity-10" />
          <p>Книги не найдены. Попробуйте изменить запрос.</p>
        </div>
      )}
    </div>
  )
}
