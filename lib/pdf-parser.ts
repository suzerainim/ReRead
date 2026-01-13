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

    // 1. Extract Text
    const textContent = await page.getTextContent()
    const pageText = textContent.items
      .map((item: any) => item.str || "")
      .join(" ")
      .trim()

    if (pageText) {
      currentContent.push(pageText)
    }

    // 2. Extract Images
    try {
      const ops = await page.getOperatorList()
      for (let j = 0; j < ops.fnArray.length; j++) {
        if (ops.fnArray[j] === pdfjsLib.OPS.paintImageXObject) {
          const objId = ops.argsArray[j][0]
          const obj = await page.commonObjs.get(objId) || await page.objs.get(objId);

          if (obj && obj.data) {
            // Convert pixels to data URL using a temporary canvas
            const canvas = document.createElement('canvas');
            canvas.width = obj.width;
            canvas.height = obj.height;
            const ctx = canvas.getContext('2d');
            if (ctx) {
              const imageData = ctx.createImageData(obj.width, obj.height);
              // PDF.js image data might be in different formats, but usually it's RGB
              // We need to convert it to RGBA for canvas
              const data = imageData.data;
              let k = 0;
              let m = 0;
              for (let n = 0; n < obj.width * obj.height; n++) {
                data[k++] = obj.data[m++]; // R
                data[k++] = obj.data[m++]; // G
                data[k++] = obj.data[m++]; // B
                data[k++] = 255;           // A
              }
              ctx.putImageData(imageData, 0, 0);
              currentContent.push(`IMG:${canvas.toDataURL('image/png')}`);
            }
          }
        }
      }
    } catch (e) {
      console.error("Failed to extract images from page", i, e);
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
