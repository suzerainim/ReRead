// EPUB Parser - использует JSZip для распаковки

export interface EPUBBook {
  title: string
  author: string
  chapters: { title: string; content: string }[]
  cover?: string
  images: Map<string, string>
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

  // Extract all images first
  const images = new Map<string, string>()
  const imageItems = Array.from(manifest).filter(item => item.getAttribute("media-type")?.startsWith("image/"))

  for (const item of imageItems) {
    const id = item.getAttribute("id")
    const href = item.getAttribute("href")
    const mediaType = item.getAttribute("media-type")
    if (id && href) {
      const filePath = opfDir ? `${opfDir}/${href}` : href
      const imgFile = zip.file(filePath)
      if (imgFile) {
        const base64 = await imgFile.async("base64")
        images.set(id, `data:${mediaType};base64,${base64}`)
        // Also map href as ID for HTML lookup
        images.set(href, `data:${mediaType};base64,${base64}`)
      }
    }
  }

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
    const bodyText = await extractTextFromHTML(htmlDoc.body, images)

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
    cover = images.get(coverId)
  }

  return { title, author, chapters, cover, images }
}

async function extractTextFromHTML(element: Element, images: Map<string, string>): Promise<string> {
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
          // Find by href in our images map
          const imageId = src.split('/').pop() || src
          if (images.has(src) || images.has(imageId)) {
            paragraphs.push(`[[IMAGE:${src}]]`)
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
