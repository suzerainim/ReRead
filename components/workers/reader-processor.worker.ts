// reader-processor.worker.ts
self.onmessage = (e: MessageEvent) => {
    const { chapters, bookTitle, fontSize, lineHeight, fontFamily } = e.data;

    const blocks = [];

    for (let chIdx = 0; chIdx < chapters.length; chIdx++) {
        const chapter = chapters[chIdx];

        if (chIdx === 0 && bookTitle) {
            blocks.push({
                id: `book-cover`,
                chapterIndex: 0,
                content: bookTitle,
                type: 'cover',
                offsetInChapter: 0,
                estimatedHeight: 600
            });
        } else {
            blocks.push({
                id: `ch-${chIdx}-title`,
                chapterIndex: chIdx,
                content: chapter.title,
                type: 'title',
                offsetInChapter: 0,
                estimatedHeight: 120
            });
        }

        // Split paragraphs without creating too many intermediate arrays
        const paragraphs = chapter.content.split("\n");
        let currentSearchPos = 0;

        for (let pIdx = 0; pIdx < paragraphs.length; pIdx++) {
            const p = paragraphs[pIdx];
            const text = p.trim();
            if (!text) continue;

            const exactOffset = chapter.content.indexOf(text, currentSearchPos);
            const finalOffset = exactOffset !== -1 ? exactOffset : currentSearchPos;
            currentSearchPos = finalOffset + text.length;

            // Detection for markers like [[IMAGE:id]] and legacy IMG: format
            const isImage = text.startsWith("[[IMAGE:") || text.startsWith("IMG:") || text.includes("<img");

            let estimatedH = 100;
            if (isImage) {
                estimatedH = 400;
            } else {
                const charsPerLine = fontSize > 30 ? 45 : fontSize > 24 ? 55 : 75;
                const lineHeightPx = fontSize * lineHeight;
                const lines = Math.ceil(text.length / charsPerLine);
                estimatedH = Math.max(80, (lines * lineHeightPx) + 40);
            }

            blocks.push({
                id: `ch-${chIdx}-p-${pIdx}`,
                chapterIndex: chIdx,
                content: text,
                type: 'paragraph',
                offsetInChapter: finalOffset,
                estimatedHeight: estimatedH
            });
        }
    }

    self.postMessage({ status: 'success', blocks });
};
