"use client"

import type { Chapter } from "./reader"
import { Button } from "@/components/ui/button"
import { ScrollArea } from "@/components/ui/scroll-area"
import { X, BookOpen } from "lucide-react"

interface TableOfContentsProps {
  chapters: Chapter[]
  currentChapterIndex: number
  onChapterSelect: (index: number) => void
  onClose: () => void
}

export function TableOfContents({ chapters, currentChapterIndex, onChapterSelect, onClose }: TableOfContentsProps) {
  return (
    <div className="w-72 h-full border-r border-border bg-sidebar flex flex-col">
      <div className="flex items-center justify-between px-4 py-3 border-b border-sidebar-border">
        <div className="flex items-center gap-2 text-sidebar-foreground">
          <BookOpen className="w-4 h-4" />
          <span className="text-sm font-medium">Оглавление</span>
        </div>
        <Button
          variant="ghost"
          size="icon"
          className="h-7 w-7 text-sidebar-foreground hover:bg-sidebar-accent"
          onClick={onClose}
        >
          <X className="w-4 h-4" />
        </Button>
      </div>

      <ScrollArea className="flex-1">
        <div className="p-2">
          {chapters.map((chapter, index) => (
            <button
              key={index}
              onClick={() => onChapterSelect(index)}
              className={`
                w-full text-left px-3 py-2.5 rounded-md text-sm transition-colors
                ${
                  index === currentChapterIndex
                    ? "bg-sidebar-accent text-sidebar-accent-foreground font-medium"
                    : "text-sidebar-foreground/80 hover:bg-sidebar-accent/50 hover:text-sidebar-foreground"
                }
              `}
            >
              <span className="line-clamp-2">{chapter.title}</span>
              <span className="text-xs text-muted-foreground mt-0.5 block">
                ~{Math.round(chapter.content.split(/\s+/).length / 200)} мин
              </span>
            </button>
          ))}
        </div>
      </ScrollArea>

      <div className="px-4 py-3 border-t border-sidebar-border">
        <div className="text-xs text-muted-foreground">
          {currentChapterIndex + 1} из {chapters.length} глав
        </div>
      </div>
    </div>
  )
}
