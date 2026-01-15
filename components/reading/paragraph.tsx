"use client"

import React, { useMemo } from "react"

interface ParagraphProps {
    text: string
    searchQuery: string
    multiHighlights?: string[]
    theme: string
    isActive?: boolean
    charIndex?: number
    tempoMode?: string
    onSpeak?: () => void
    isChapterStart?: boolean
    paragraphOffset?: number
}

const MemoizedParagraphInternal = ({
    text,
    searchQuery,
    multiHighlights = [],
    theme,
    isActive,
    charIndex = -1,
    tempoMode = 'off',
    onSpeak,
    isChapterStart,
    paragraphOffset
}: ParagraphProps) => {
    const trimmedText = text.trim()
    const isBase64Debris = useMemo(() => {
        // Hide fragments that look like raw base64 from legacy broken uploads
        return trimmedText.length > 100 && !trimmedText.includes(" ") && /^[A-Za-z0-9+/=]+$/.test(trimmedText) && !trimmedText.startsWith("IMG:")
    }, [trimmedText])

    const isBlock = trimmedText === "---" || trimmedText === "***" || trimmedText.startsWith("IMG:") || text.includes("<img")
    const isPossibleHeader = trimmedText.length < 50 || trimmedText.startsWith("Наблюдение") || trimmedText.includes("Глава")

    const wordsWithOffsets = useMemo(() => {
        if (isBlock || isBase64Debris) return []
        const words = text.split(/(\s+)/);
        let currentPos = 0;
        return words.map(word => {
            const start = currentPos;
            currentPos += word.length;
            return { word, start, end: currentPos };
        });
    }, [text, isBlock, isBase64Debris]);

    const content = useMemo(() => {
        if (isBase64Debris) return null
        if (text === "---" || text === "***") {
            return <hr className="my-12 border-t border-white/10 w-1/3 mx-auto" />
        }

        if (trimmedText.startsWith("IMG:") || text.includes("<img")) {
            const srcMatch = trimmedText.match(/src="([^"]+)"/) || [null, trimmedText.replace("IMG:", "").trim()]
            const src = (srcMatch[1] as string || "").replace(/\s/g, "")

            if (!src || src.length < 10) return null

            return (
                <figure className="my-8 space-y-3 break-inside-avoid">
                    <div className="relative group overflow-hidden rounded-2xl border border-white/10 bg-white/5 mx-auto w-fit max-w-full shadow-2xl">
                        <img
                            src={src}
                            alt="Illustration"
                            className="block h-auto max-w-full object-contain max-h-[65vh] transition-transform duration-700 group-hover:scale-[1.01]"
                            loading="lazy"
                            decoding="async"
                            onError={(e) => {
                                // Hide broken images
                                (e.target as HTMLElement).style.display = 'none';
                            }}
                        />
                    </div>
                </figure>
            )
        }

        const highlights = [...multiHighlights]
        if (searchQuery.trim()) highlights.push(searchQuery.trim())

        const renderTextWithDropCap = (txt: string) => {
            if (isChapterStart && txt.length > 10 && !isBlock) {
                const firstChar = txt.charAt(0)
                const rest = txt.slice(1)
                return (
                    <>
                        <span className="float-left text-6xl md:text-7xl font-bold mr-3 mt-1 leading-[0.8] text-blue-500 drop-shadow-sm select-none animate-in fade-in zoom-in duration-1000">
                            {firstChar}
                        </span>
                        {rest}
                    </>
                )
            }
            return txt
        }

        if (highlights.length === 0) {
            if (!isActive || charIndex === -1) return renderTextWithDropCap(text);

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
        const sorted = highlights.filter((h: string) => h.length > 0).sort((a, b) => b.length - a.length)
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
            if (part === "") return null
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

            return part
        })
    }, [text, searchQuery, multiHighlights, isActive, charIndex, wordsWithOffsets, tempoMode, isChapterStart, isBlock]);

    return (
        <div
            className={`paragraph-wrapper group/para transition-all duration-500 ${isActive ? 'scale-[1.01]' : ''}`}
            data-offset={paragraphOffset}
            onDoubleClick={onSpeak}
            style={{
                textIndent: (isBlock || isPossibleHeader || (isChapterStart && text.length > 20)) ? "0" : "2em",
                color: isActive ? undefined : (theme === "sepia" ? "#5c4b37" : "inherit"),
                fontFamily: "inherit",
                backgroundColor: isActive
                    ? (tempoMode === 'smooth' ? "rgba(34,211,238,0.1)" : "rgba(59,130,246,0.08)")
                    : "transparent",
                borderRadius: "12px",
                padding: isActive ? "12px 16px" : "0",
                margin: "0 0 32px 0",
                borderLeft: "none",
                boxShadow: isActive ? "0 10px 30px -10px rgba(0,0,0,0.5)" : "none",
                transition: "all 0.5s cubic-bezier(0.4, 0, 0.2, 1)",
                contentVisibility: "auto",
                containIntrinsicSize: "0 50px"
            }}
        >
            <div className={`relative transition-transform duration-300`}>
                {content}
            </div>
        </div>
    )
}

export const MemoizedParagraph = React.memo(MemoizedParagraphInternal)
MemoizedParagraph.displayName = "MemoizedParagraph"
