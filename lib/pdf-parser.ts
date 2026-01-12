// PDF Parser - извлекает текст из PDF

export interface PDFBook {
  title: string
  author: string
  chapters: { title: string; content: string }[]
}

export async function parsePDF(file: File): Promise<PDFBook> {
  const pdfjsLib = await import("pdfjs-dist")

  // Настраиваем worker
  pdfjsLib.GlobalWorkerOptions.workerSrc = `//cdnjs.cloudflare.com/ajax/libs/pdf.js/${pdfjsLib.version}/pdf.worker.min.js`

  const arrayBuffer = await file.arrayBuffer()
  const pdf = await pdfjsLib.getDocument({ data: arrayBuffer }).promise

  // Получаем метаданные
  const metadata = await pdf.getMetadata()
  const info = (metadata.info as Record<string, string>) || {}
  const title = info.Title || file.name.replace(".pdf", "")
  const author = info.Author || "Неизвестный автор"

  // Извлекаем текст со всех страниц
  const chapters: { title: string; content: string }[] = []
  const pagesPerChapter = 10 // Группируем страницы в "главы"

  let currentContent: string[] = []
  let chapterNum = 1

  for (let i = 1; i <= pdf.numPages; i++) {
    const page = await pdf.getPage(i)
    const textContent = await page.getTextContent()
    const pageText = textContent.items
      .map((item: { str?: string }) => item.str || "")
      .join(" ")
      .trim()

    if (pageText) {
      currentContent.push(pageText)
    }

    // Создаём новую "главу" каждые N страниц
    if (i % pagesPerChapter === 0 || i === pdf.numPages) {
      if (currentContent.length > 0) {
        chapters.push({
          title: `Часть ${chapterNum}`,
          content: currentContent.join("\n\n"),
        })
        currentContent = []
        chapterNum++
      }
    }
  }

  return { title, author, chapters }
}

export function isPDFFile(filename: string): boolean {
  return filename.toLowerCase().endsWith(".pdf")
}
