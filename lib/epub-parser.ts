// EPUB Parser - использует JSZip для распаковки

export interface EPUBBook {
  title: string
  author: string
  chapters: { title: string; content: string }[]
  cover?: string
}

export async function parseEPUB(file: File): Promise<EPUBBook> {
  const JSZip = (await import("jszip")).default
  const zip = await JSZip.loadAsync(file)

  // Читаем container.xml для нахождения корневого файла
  const containerXml = await zip.file("META-INF/container.xml")?.async("text")
  if (!containerXml) throw new Error("Invalid EPUB: no container.xml")

  const parser = new DOMParser()
  const containerDoc = parser.parseFromString(containerXml, "text/xml")
  const rootfilePath = containerDoc.querySelector("rootfile")?.getAttribute("full-path")
  if (!rootfilePath) throw new Error("Invalid EPUB: no rootfile")

  // Читаем OPF файл
  const opfContent = await zip.file(rootfilePath)?.async("text")
  if (!opfContent) throw new Error("Invalid EPUB: no OPF file")

  const opfDoc = parser.parseFromString(opfContent, "text/xml")
  const opfDir = rootfilePath.split("/").slice(0, -1).join("/")

  // Получаем метаданные
  const title = opfDoc.querySelector("metadata title, dc\\:title")?.textContent || "Без названия"
  const author = opfDoc.querySelector("metadata creator, dc\\:creator")?.textContent || "Неизвестный автор"

  // Получаем список файлов содержимого в правильном порядке
  const spine = opfDoc.querySelectorAll("spine itemref")
  const manifest = opfDoc.querySelectorAll("manifest item")

  const manifestMap = new Map<string, { href: string; mediaType: string }>()
  manifest.forEach((item) => {
    const id = item.getAttribute("id")
    const href = item.getAttribute("href")
    const mediaType = item.getAttribute("media-type")
    if (id && href) {
      manifestMap.set(id, { href, mediaType: mediaType || "" })
    }
  })

  // Читаем главы
  const chapters: { title: string; content: string }[] = []

  for (let i = 0; i < spine.length; i++) {
    const idref = spine[i].getAttribute("idref")
    if (!idref) continue

    const manifestItem = manifestMap.get(idref)
    if (!manifestItem || !manifestItem.mediaType.includes("html")) continue

    const filePath = opfDir ? `${opfDir}/${manifestItem.href}` : manifestItem.href
    const htmlContent = await zip.file(filePath)?.async("text")
    if (!htmlContent) continue

    const htmlDoc = parser.parseFromString(htmlContent, "text/html")
    const chapterDir = filePath.split("/").slice(0, -1).join("/")
    const bodyText = await extractTextFromHTML(htmlDoc.body, zip, chapterDir)

    // Пытаемся найти заголовок главы
    const h1 = htmlDoc.querySelector("h1, h2, h3")?.textContent?.trim()
    const chapterTitle = h1 || `Глава ${chapters.length + 1}`

    if (bodyText.trim()) {
      chapters.push({ title: chapterTitle, content: bodyText })
    }
  }

  // Ищем обложку
  let cover: string | undefined
  const coverMeta = opfDoc.querySelector('meta[name="cover"]')
  const coverId = coverMeta?.getAttribute("content")
  if (coverId) {
    const coverItem = manifestMap.get(coverId)
    if (coverItem) {
      const coverPath = opfDir ? `${opfDir}/${coverItem.href}` : coverItem.href
      const coverData = await zip.file(coverPath)?.async("base64")
      if (coverData) {
        cover = `data:${coverItem.mediaType};base64,${coverData}`
      }
    }
  }

  return { title, author, chapters, cover }
}

async function extractTextFromHTML(element: Element, zip: any, currentDir: string): Promise<string> {
  const paragraphs: string[] = []
  let currentParagraph = ""

  const flushParagraph = () => {
    if (currentParagraph.trim()) {
      paragraphs.push(currentParagraph.trim())
      currentParagraph = ""
    }
  }

  const walk = async (node: Node) => {
    if (node.nodeType === Node.TEXT_NODE) {
      currentParagraph += node.textContent || ""
    } else if (node.nodeType === Node.ELEMENT_NODE) {
      const el = node as Element
      const tag = el.tagName.toLowerCase()

      if (tag === "img" || tag === "image") {
        flushParagraph()
        let src = el.getAttribute("src") || el.getAttribute("xlink:href") || el.getAttribute("href")
        if (src) {
          const resolvedPath = src.startsWith("/") ? src.slice(1) : (currentDir ? `${currentDir}/${src}` : src)
          const cleanPath = resolvedPath.split("/").reduce((acc: string[], part) => {
            if (part === "..") acc.pop()
            else if (part !== ".") acc.push(part)
            return acc
          }, []).join("/")

          const imgFile = zip.file(cleanPath)
          if (imgFile) {
            const base64 = (await imgFile.async("base64")).replace(/\s/g, "")
            const ext = cleanPath.split(".").pop()?.toLowerCase() || "jpeg"
            paragraphs.push(`IMG:data:image/${ext};base64,${base64}`)
          }
        }
      } else if (tag === "br") {
        flushParagraph()
      } else if (["p", "div", "section", "article", "li", "h1", "h2", "h3", "h4", "h5", "h6", "tr", "blockquote"].includes(tag)) {
        flushParagraph()
        for (const child of Array.from(el.childNodes)) {
          await walk(child)
        }
        flushParagraph()
      } else if (!["script", "style", "nav", "header", "footer"].includes(tag)) {
        // Assume inline or other container - just walk children
        for (const child of Array.from(el.childNodes)) {
          await walk(child)
        }
      }
    }
  }

  await walk(element)
  flushParagraph()
  return paragraphs.join("\n\n")
}

export function isEPUBFile(filename: string): boolean {
  return filename.toLowerCase().endsWith(".epub")
}
