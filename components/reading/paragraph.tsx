"use client"

import React, { useMemo, useState, useEffect } from "react"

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
    bookId?: string
}

// Sub-component for lazy loading from IndexedDB
const LazyImage = ({ bookId, imageId }: { bookId: string, imageId: string }) => {
    const [src, setSrc] = useState<string | null>(null);

    useEffect(() => {
        let isMounted = true;
        const load = async () => {
            try {
                const { getBookImage } = await import("@/lib/db");
                const data = await getBookImage(bookId, imageId);
                if (isMounted && data) setSrc(data);
            } catch (err) {
                console.error(`[Paragraph] Failed to fetch image ${imageId}:`, err);
            }
        };
        load();
        return () => { isMounted = false; };
    }, [bookId, imageId]);

    if (!src) return (
        <div className="w-full aspect-video bg-zinc-800/10 animate-pulse rounded-2xl my-8 flex items-center justify-center text-zinc-400 text-xs">
            Загрузка изображения...
        </div>
    );

    return (
        <figure className="my-10 block w-full overflow-hidden rounded-2xl border border-white/5 bg-white/5 shadow-2xl transition-all">
            <img
                src={src}
                alt=""
                className="block h-auto max-w-full mx-auto max-h-[85vh] object-contain transition-transform duration-700 hover:scale-[1.01]"
                loading="lazy"
                decoding="async"
            />
        </figure>
    );
};

// Sub-component for TTS word highlighting to prevent parent re-renders
const TtsHighlight = ({ text, charIndex, active }: { text: string, charIndex: number, active?: boolean }) => {
    if (!active || charIndex < 0 || charIndex >= text.length) return <>{text}</>;

    let start = charIndex;
    while (start > 0 && !/\s/.test(text[start - 1])) start--;
    let end = charIndex;
    while (end < text.length && !/\s/.test(text[end])) end++;

    const before = text.slice(0, start);
    const word = text.slice(start, end);
    const after = text.slice(end);

    return (
        <>
            {before}
            <mark className="bg-blue-500/30 text-white rounded px-0.5 border-b-2 border-blue-400">
                {word}
            </mark>
            {after}
        </>
    );
};

const MemoizedParagraphInternal = ({
    text,
    searchQuery,
    multiHighlights = [],
    theme,
    isActive,
    charIndex = -1,
    onSpeak,
    isChapterStart,
    paragraphOffset,
    bookId
}: ParagraphProps) => {

    // 1. Split by images (fastest)
    const contentParts = useMemo(() => {
        if (!text) return [];
        if (text === "---" || text === "***") return [{ type: 'hr' }];

        const result: any[] = [];
        const markerPattern = /\[\[IMAGE:([^\]]+)\]\]/g;
        let lastPos = 0;
        let match;

        while ((match = markerPattern.exec(text)) !== null) {
            const beforeMatch = text.slice(lastPos, match.index);
            if (beforeMatch && beforeMatch.trim()) {
                result.push({ type: 'text', content: beforeMatch });
            }
            result.push({ type: 'imageMarker', imageId: match[1] });
            lastPos = markerPattern.lastIndex;
        }

        const remaining = text.slice(lastPos);
        if (remaining && remaining.trim()) result.push({ type: 'text', content: remaining });

        return result;
    }, [text]);

    // 2. Render content with zero layout shift styles
    const renderedContent = useMemo(() => {
        return contentParts.map((item, index) => {
            if (item.type === 'hr') return <hr key={index} className="my-12 border-t border-white/10 w-1/3 mx-auto" />;
            if (item.type === 'imageMarker' && bookId) return <LazyImage key={index} bookId={bookId} imageId={item.imageId} />;

            const txt = item.content;
            if (!txt) return null;

            // Handle search highlighting
            const highlights = [...multiHighlights];
            if (searchQuery.trim()) highlights.push(searchQuery.trim());

            const renderStyled = (content: string) => {
                if (isChapterStart && index === 0 && content.length > 5) {
                    const first = content.charAt(0);
                    const rest = content.slice(1);
                    return (
                        <>
                            <span className="float-left text-7xl font-bold mr-4 mt-1 leading-[0.8] opacity-90 select-none">{first}</span>
                            <TtsHighlight text={rest} charIndex={charIndex - 1} active={isActive} />
                        </>
                    );
                }
                return <TtsHighlight text={content} charIndex={charIndex} active={isActive} />;
            };

            if (highlights.length === 0) return <span key={index}>{renderStyled(txt)}</span>;

            const sortedH = highlights.filter(h => h.length > 0).sort((a, b) => b.length - a.length);
            const pattern = `(${sortedH.map(h => h.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|')})`;
            const textParts = txt.split(new RegExp(pattern, 'gi'));

            return (
                <span key={index}>
                    {textParts.map((tp: string, i: number) => {
                        const isMatch = highlights.some(h => tp.toLowerCase() === h.toLowerCase());
                        return isMatch ? (
                            <mark key={i} className="bg-blue-500/40 text-white rounded-md px-0.5">{tp}</mark>
                        ) : (
                            (index === 0 && i === 0) ? renderStyled(tp) : <TtsHighlight text={tp} charIndex={charIndex} active={isActive} />
                        );
                    })}
                </span>
            );
        });
    }, [contentParts, multiHighlights, searchQuery, isChapterStart, isActive, charIndex, bookId]);

    return (
        <div
            className={`paragraph-wrapper transition-all duration-300 ${isActive ? 'bg-blue-500/5 ring-1 ring-blue-500/20 shadow-[0_4px_20px_-4px_rgba(59,130,246,0.15)] scale-[1.02]' : 'hover:bg-white/5'}`}
            data-offset={paragraphOffset}
            onDoubleClick={onSpeak}
            lang="ru"
            style={{
                textIndent: (text.includes("IMAGE") || isChapterStart) ? "0" : "2em",
                padding: "16px 20px", // FIXED: Always same padding to prevent layout shifts
                margin: "0 0 12px 0",
                borderRadius: "16px",
                lineHeight: "1.8",
                fontSize: "1.2rem",
                textAlign: "justify",
                color: theme === "sepia" ? "#5c4b37" : (theme === "night-plus" ? "#AAAAAA" : "inherit"),
                wordBreak: "break-word",
                hyphens: "auto"
            }}
        >
            <div className="relative">
                {renderedContent}
            </div>
        </div >
    )
}

export const MemoizedParagraph = React.memo(MemoizedParagraphInternal)
MemoizedParagraph.displayName = "MemoizedParagraph"
