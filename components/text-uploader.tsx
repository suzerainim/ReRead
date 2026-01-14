"use client"

import type React from "react"
import { useState, useCallback, useEffect } from "react"
import { Upload, FileText, Clipboard, BookOpen, Search, Loader2 } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Textarea } from "@/components/ui/textarea"
import { isFB2File } from "@/lib/fb2-parser"
import { isEPUBFile } from "@/lib/epub-parser"
import { parsePDF, isPDFFile } from "@/lib/pdf-parser"
import Link from "next/link"

interface TextUploaderProps {
  onTextLoad: (
    text: string,
    metadata?: { title: string; author: string; chapters: { title: string; content: string }[]; cover?: string },
  ) => void
}

export function TextUploader({ onTextLoad }: TextUploaderProps) {
  const [text, setText] = useState("")
  const [isDragging, setIsDragging] = useState(false)
  const [isLoading, setIsLoading] = useState(false)
  const [loadingStatus, setLoadingStatus] = useState("")

  useEffect(() => {
    const preventDefault = (e: DragEvent) => {
      e.preventDefault()
      e.stopPropagation()
    }

    window.addEventListener("dragover", preventDefault)
    window.addEventListener("drop", preventDefault)

    return () => {
      window.removeEventListener("dragover", preventDefault)
      window.removeEventListener("drop", preventDefault)
    }
  }, [])

  const handleFileUpload = useCallback(
    async (file: File) => {
      setIsLoading(true)
      setLoadingStatus("Загрузка файла...")

      const runWorker = (type: 'fb2' | 'epub', file: File) => {
        return new Promise<any>((resolve, reject) => {
          const worker = new Worker(new URL('./workers/parse-book.worker.ts', import.meta.url))
          worker.onmessage = (e) => {
            if (e.data.status === 'success') {
              resolve(e.data.data)
            } else {
              reject(new Error(e.data.error))
            }
            worker.terminate()
          }
          worker.onerror = (err) => {
            reject(err)
            worker.terminate()
          }
          worker.postMessage({ type, file })
        })
      }

      try {
        if (isFB2File(file.name)) {
          setLoadingStatus("Парсинг FB2 (Worker)...")
          const book = await runWorker('fb2', file)

          const fullText = book.chapters.map((ch: any) => `${ch.title}\n\n${ch.content}`).join("\n\n")
          onTextLoad(fullText, {
            title: book.title,
            author: book.author,
            chapters: book.chapters,
            cover: book.cover,
          })
        } else if (isEPUBFile(file.name)) {
          setLoadingStatus("Парсинг EPUB (Worker)...")
          const book = await runWorker('epub', file)

          const fullText = book.chapters.map((ch: any) => `${ch.title}\n\n${ch.content}`).join("\n\n")
          onTextLoad(fullText, {
            title: book.title,
            author: book.author,
            chapters: book.chapters,
            cover: book.cover,
          })
        } else if (isPDFFile(file.name)) {
          setLoadingStatus("Парсинг PDF...")
          // PDF still on main thread for now due to canvas dependency
          const book = await parsePDF(file)
          const fullText = book.chapters.map((ch) => `${ch.title}\n\n${ch.content}`).join("\n\n")
          onTextLoad(fullText, {
            title: book.title,
            author: book.author,
            chapters: book.chapters,
          })
        } else if (file.type === "text/plain" || file.name.endsWith(".txt")) {
          setLoadingStatus("Чтение текста...")
          const content = await file.text()
          onTextLoad(content)
        } else {
          alert("Поддерживаются форматы: FB2, EPUB, PDF, TXT")
        }
      } catch (error) {
        console.error("Ошибка при чтении файла:", error)
        alert("Не удалось прочитать файл. Возможно, формат повреждён.")
      } finally {
        setIsLoading(false)
        setLoadingStatus("")
      }
    },
    [onTextLoad],
  )

  const handleDrop = useCallback(
    (e: React.DragEvent) => {
      e.preventDefault()
      setIsDragging(false)
      const file = e.dataTransfer.files[0]
      if (file) handleFileUpload(file)
    },
    [handleFileUpload],
  )

  const handlePaste = useCallback(async () => {
    try {
      const clipboardText = await navigator.clipboard.readText()
      if (clipboardText) {
        setText(clipboardText)
      }
    } catch {
      alert("Не удалось прочитать буфер обмена")
    }
  }, [])

  const handleSubmit = useCallback(() => {
    if (text.trim().length > 100) {
      onTextLoad(text.trim())
    } else {
      alert("Текст слишком короткий. Минимум 100 символов.")
    }
  }, [text, onTextLoad])

  return (
    <div className="flex items-center justify-center h-full p-6">
      <div className="w-full max-w-lg space-y-6">
        {/* Logo */}
        <div className="text-center space-y-2">
          <div className="flex justify-center">
            <div className="w-16 h-16 rounded-2xl bg-primary/10 flex items-center justify-center">
              <BookOpen className="w-8 h-8 text-primary" />
            </div>
          </div>
          <h1 className="text-2xl font-serif font-bold text-foreground">ActiveReader</h1>
          <p className="text-sm text-muted-foreground">Читайте с проверкой понимания</p>
        </div>

        {/* Search link */}
        <Button asChild variant="outline" className="w-full gap-2 bg-transparent">
          <Link href="/search">
            <Search className="w-4 h-4" />
            Найти книгу в Anna&apos;s Archive
          </Link>
        </Button>

        {/* Drop Zone */}
        <div
          onDragOver={(e) => {
            e.preventDefault()
            setIsDragging(true)
          }}
          onDragLeave={() => setIsDragging(false)}
          onDrop={handleDrop}
          className={`
            border border-dashed rounded-xl p-8 text-center transition-all cursor-pointer
            ${isDragging
              ? "border-primary bg-primary/5 scale-[1.02]"
              : "border-border hover:border-primary/50 hover:bg-muted/30"
            }
            ${isLoading ? "opacity-50 pointer-events-none" : ""}
          `}
          onClick={() => !isLoading && document.getElementById("file-input")?.click()}
        >
          {isLoading ? (
            <>
              <Loader2 className="w-8 h-8 mx-auto mb-3 text-primary animate-spin" />
              <p className="text-sm text-muted-foreground">{loadingStatus}</p>
            </>
          ) : (
            <>
              <Upload
                className={`w-8 h-8 mx-auto mb-3 transition-colors ${isDragging ? "text-primary" : "text-muted-foreground"}`}
              />
              <p className="text-sm text-muted-foreground">
                Перетащите файл <span className="text-primary font-medium">FB2</span>,{" "}
                <span className="text-primary font-medium">EPUB</span>,{" "}
                <span className="text-primary font-medium">PDF</span> или{" "}
                <span className="text-primary font-medium">TXT</span>
              </p>
              <p className="text-xs text-muted-foreground/70 mt-1">или нажмите чтобы выбрать</p>
            </>
          )}
          <input
            id="file-input"
            type="file"
            accept=".txt,.fb2,.epub,.pdf,text/plain,application/epub+zip,application/pdf"
            className="hidden"
            onChange={(e) => {
              const file = e.target.files?.[0]
              if (file) handleFileUpload(file)
            }}
          />
        </div>

        {/* Divider */}
        <div className="flex items-center gap-4">
          <div className="flex-1 h-px bg-border" />
          <span className="text-xs text-muted-foreground">или вставьте текст</span>
          <div className="flex-1 h-px bg-border" />
        </div>

        {/* Text Input */}
        <div className="space-y-3">
          <div className="flex items-center justify-end">
            <Button
              variant="ghost"
              size="sm"
              onClick={handlePaste}
              className="gap-1.5 text-xs text-muted-foreground hover:text-foreground"
            >
              <Clipboard className="w-3.5 h-3.5" />
              Вставить
            </Button>
          </div>
          <Textarea
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder="Вставьте сюда текст книги или статьи..."
            className="min-h-37.5 resize-none bg-muted/30 border-border/50 focus:border-primary/50 font-serif"
          />
          <div className="flex items-center justify-between">
            <span className="text-xs text-muted-foreground">
              {text.length > 0 &&
                `${text.length} символов · ~${Math.round(text.split(/\s+/).filter(Boolean).length / 200)} мин`}
            </span>
            <Button onClick={handleSubmit} disabled={text.trim().length < 100} className="gap-2" size="sm">
              <FileText className="w-4 h-4" />
              Читать
            </Button>
          </div>
        </div>
      </div>
    </div>
  )
}
