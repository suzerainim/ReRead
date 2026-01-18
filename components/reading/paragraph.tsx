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

const IMG_REGEX = /((?:IMG:)?data:image\/[^;]+;base64,[A-Za-z0-9+/=\s\n\r]+)/gi;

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

    // Helper to convert base64 to Blob
    const b64toBlob = (b64Data: string, contentType = '', sliceSize = 512) => {
        const byteCharacters = atob(b64Data);
        const byteArrays = [];
        for (let offset = 0; offset < byteCharacters.length; offset += sliceSize) {
            const slice = byteCharacters.slice(offset, offset + sliceSize);
            const byteNumbers = new Array(slice.length);
            for (let i = 0; i < slice.length; i++) {
                byteNumbers[i] = slice.charCodeAt(i);
            }
            const byteArray = new Uint8Array(byteNumbers);
            byteArrays.push(byteArray);
        }
        return new Blob(byteArrays, { type: contentType });
    }

    // 1. Разбиваем контент на текстовые блоки и блоки изображений
    const contentParts = useMemo(() => {
        if (!text) return [];
        if (text === "---" || text === "***") return [{ type: 'hr' }];

        const parts = text.split(IMG_REGEX);
        const result: any[] = [];

        parts.forEach((part) => {
            if (!part) return;

            const trimmed = part.trim();
            const clean = trimmed.replace("IMG:", "").replace(/\s/g, "");

            // Проверка на Base64 изображение
            const isBase64Img = trimmed.includes("data:image/");

            // Проверка на сырые бинарные данные (магические числа)
            // PNG: \x89PNG, JPEG: \xff\xd8\xff, GIF: GIF8, PDF: %PDF
            const isBinary = /^(\x89PNG|\xff\xd8\xff|GIF8|%PDF)/.test(part);

            if (isBase64Img) {
                let src = clean;
                if (!src.startsWith("data:")) {
                    // Пытаемся определить формат по началу base64
                    let mime = "image/jpeg";
                    if (clean.startsWith("iVBORw0KGgo")) mime = "image/png";
                    else if (clean.startsWith("R0lGODlh") || clean.startsWith("R0lGODsh")) mime = "image/gif";
                    src = `data:${mime};base64,${clean}`;
                }
                result.push({ type: 'image', src, isBlob: false });
            } else if (isBinary) {
                try {
                    let type = "image/png";
                    if (part.startsWith("%PDF")) type = "application/pdf";
                    else if (part.startsWith("\xff\xd8\xff")) type = "image/jpeg";
                    else if (part.startsWith("GIF8")) type = "image/gif";

                    const bytes = new Uint8Array(part.length);
                    for (let i = 0; i < part.length; i++) bytes[i] = part.charCodeAt(i);
                    const blob = new Blob([bytes], { type });
                    const url = URL.createObjectURL(blob);
                    result.push({ type: 'image', src: url, isBlob: true, blobType: type });
                } catch (e) {
                    console.error("Binary to blob failed", e);
                }
            } else {
                // Если в тексте остались куски "IMG:", чистим их
                const cleanText = part.replace(/IMG:/g, "").trim();
                if (cleanText) {
                    // Дополнительная проверка: не является ли этот кусок огромным куском "мусора" (бинарщины)
                    const nonPrintable = (part.match(/[^\x20-\x7E\s]/g) || []).length;
                    if (nonPrintable / part.length > 0.3 && part.length > 100) {
                        // Это явно бинарный мусор, не рендерим как текст
                        return;
                    }
                    result.push({ type: 'text', content: part });
                }
            }
        });

        return result;
    }, [text]);

    // Cleanup Object URLs
    React.useEffect(() => {
        return () => {
            contentParts.forEach(part => {
                if (part.isBlob && part.src.startsWith('blob:')) {
                    URL.revokeObjectURL(part.src);
                }
            });
        };
    }, [contentParts]);

    // Рендеринг частей
    const renderedContent = useMemo(() => {
        return contentParts.map((item, index) => {
            if (item.type === 'hr') {
                return <hr key={index} className="my-12 border-t border-white/10 w-1/3 mx-auto" />;
            }

            if (item.type === 'image') {
                if (item.blobType === 'application/pdf') {
                    return (
                        <div key={index} className="my-6 p-4 bg-white/5 border border-white/10 rounded-xl flex items-center justify-between">
                            <div className="flex items-center gap-3">
                                <div className="w-10 h-10 bg-red-500/20 rounded flex items-center justify-center">
                                    <span className="text-[10px] font-bold text-red-400">PDF</span>
                                </div>
                                <span className="text-sm font-medium">Document File</span>
                            </div>
                            <a href={item.src} download="document.pdf" className="text-xs text-blue-400 hover:underline">Download</a>
                        </div>
                    );
                }

                return (
                    <figure
                        key={index}
                        className="my-8 block w-full overflow-hidden rounded-2xl border border-white/5 bg-white/5 shadow-2xl transition-all"
                        style={{ aspectRatio: "16 / 9" }} // Placeholder aspect ratio to reduce CLS
                    >
                        <img
                            src={item.src}
                            alt="Illustration"
                            className="block h-auto max-w-full mx-auto max-h-[85vh] object-contain transition-transform duration-700 hover:scale-[1.01]"
                            loading="lazy"
                            decoding="async" // Better performance
                            onLoad={(e) => {
                                // Once loaded, remove the fixed aspect ratio to show true dimensions
                                (e.target as HTMLElement).parentElement?.style.setProperty('aspect-ratio', 'auto');
                            }}
                            onError={(e) => {
                                (e.target as HTMLElement).closest('figure')?.style.setProperty('display', 'none');
                            }}
                        />
                    </figure>
                );
            }

            // Рендеринг текста
            const txt = item.content;
            const highlights = [...multiHighlights];
            if (searchQuery.trim()) highlights.push(searchQuery.trim());

            // If this paragraph is active and we have a charIndex, we need to highlight the current word
            if (isActive && charIndex >= 0 && charIndex < txt.length) {
                // Find word boundaries around charIndex
                let start = charIndex;
                while (start > 0 && !/\s/.test(txt[start - 1])) start--;
                let end = charIndex;
                while (end < txt.length && !/\s/.test(txt[end])) end++;

                const before = txt.slice(0, start);
                const word = txt.slice(start, end);
                const after = txt.slice(end);

                return (
                    <span key={index}>
                        {before}
                        <mark className="bg-blue-500/30 text-white rounded px-0.5 border-b-2 border-blue-400 shadow-[0_0_15px_rgba(59,130,246,0.5)] transition-all duration-200">
                            {word}
                        </mark>
                        {after}
                    </span>
                );
            }

            const renderStyled = (content: string) => {
                // Буквица для начала главы
                if (isChapterStart && index === 0 && content.length > 5) {
                    const first = content.charAt(0);
                    const rest = content.slice(1);
                    return (
                        <>
                            <span className="float-left text-7xl font-bold mr-4 mt-1 leading-[0.8] text-inherit select-none opacity-90">
                                {first}
                            </span>
                            {rest}
                        </>
                    );
                }
                return content;
            };

            if (highlights.length === 0) {
                return <span key={index}>{renderStyled(txt)}</span>;
            }

            const sortedH = highlights.filter(h => h.length > 0).sort((a, b) => b.length - a.length);
            const pattern = `(${sortedH.map(h => h.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|')})`;
            const textParts = txt.split(new RegExp(pattern, 'gi'));

            return (
                <span key={index}>
                    {textParts.map((tp: string, i: number) => {
                        const isMatch = highlights.some(h => tp.toLowerCase() === h.toLowerCase());
                        const final = (index === 0 && i === 0) ? renderStyled(tp) : tp;
                        return isMatch ? <mark key={i} className="bg-blue-500/40 text-white rounded-md px-0.5">{tp}</mark> : final;
                    })}
                </span>
            );
        });
    }, [contentParts, multiHighlights, searchQuery, isChapterStart]);

    return (
        <div
            className={`paragraph-wrapper ${isActive ? 'bg-blue-500/5 ring-1 ring-blue-500/10' : ''}`}
            data-offset={paragraphOffset}
            onDoubleClick={onSpeak}
            lang="ru"
            style={{
                textIndent: (text.includes("data:image") || text.startsWith("IMG:") || isChapterStart) ? "0" : "2em",
                padding: isActive ? "16px 20px" : "0",
                margin: "0 0 24px 0",
                borderRadius: "12px",
                lineHeight: "1.8",
                fontSize: "1.15rem",
                textAlign: "justify",
                color: isActive ? undefined : (theme === "sepia" ? "#5c4b37" : "inherit"),
                wordBreak: "break-word",
                hyphens: "auto",
                WebkitHyphens: "auto"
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
