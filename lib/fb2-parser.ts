// FB2 Parser - парсит XML формат FB2 книг

export interface FB2Book {
  title: string
  author: string
  chapters: FB2Chapter[]
  cover?: string
}

export interface FB2Chapter {
  title: string
  content: string
}

export function parseFB2(xmlString: string): FB2Book {
  const parser = new DOMParser()
  const doc = parser.parseFromString(xmlString, "text/xml")

  // Получаем информацию о книге
  const titleInfo = doc.querySelector("title-info")
  const title = titleInfo?.querySelector("book-title")?.textContent || "Без названия"

  const authorNode = titleInfo?.querySelector("author")
  const firstName = authorNode?.querySelector("first-name")?.textContent || ""
  const lastName = authorNode?.querySelector("last-name")?.textContent || ""
  const author = `${firstName} ${lastName}`.trim() || "Неизвестный автор"

  // Получаем обложку
  const coverpageImage = titleInfo?.querySelector("coverpage image")
  let cover: string | undefined
  if (coverpageImage) {
    const href = coverpageImage.getAttribute("l:href") || coverpageImage.getAttribute("xlink:href")
    if (href) {
      const binaryId = href.replace("#", "")
      // Case-insensitive search for binary content
      const binaries = Array.from(doc.querySelectorAll("binary"))
      const binary = binaries.find(b => b.getAttribute("id") === binaryId || b.id === binaryId)

      if (binary) {
        const contentType = binary.getAttribute("content-type") || "image/jpeg"
        cover = `data:${contentType};base64,${binary.textContent?.replace(/\s/g, "")}`
      }
    }
  }

  // Парсим главы из body
  const body = doc.querySelector("body")
  const chapters: FB2Chapter[] = []

  if (body) {
    const sections = body.querySelectorAll(":scope > section")

    if (sections.length > 0) {
      sections.forEach((section, index) => {
        const chapterTitle = section.querySelector("title")?.textContent?.trim() || `Глава ${index + 1}`
        const content = extractTextFromSection(section, doc)
        if (content.trim()) {
          chapters.push({ title: chapterTitle, content })
        }
      })
    } else {
      // Если нет секций, берём весь текст как одну главу
      const content = extractTextFromSection(body, doc)
      chapters.push({ title: "Текст", content })
    }
  }

  // Если глав нет, создаём одну из всего текста
  if (chapters.length === 0) {
    const allText = doc.querySelector("body")?.textContent || doc.documentElement.textContent || ""
    chapters.push({ title: "Текст", content: allText })
  }

  return { title, author, chapters, cover }
}

function extractTextFromSection(element: Element, doc: Document): string {
  const paragraphs: string[] = []

  // Рекурсивно обрабатываем элементы
  const processNode = (node: Element) => {
    const tagName = node.tagName.toLowerCase().split(":").pop() || "" // Handle namespaces

    const textTags = ["p", "v", "subtitle", "text-author", "cite", "stanza", "epigraph", "poem"]
    if (textTags.includes(tagName)) {
      const text = node.textContent?.trim()
      if (text) {
        // Пытаемся понять, не является ли текст по ошибке Base64 (например, картинка в теге <p>)
        const isSuspicious = text.length > 20 && !text.includes(" ") && /^[A-Za-z0-9+/=]+$/.test(text);
        if (!isSuspicious) {
          paragraphs.push(text)
        }
      }
    } else if (tagName === "empty-line") {
      paragraphs.push("")
    } else if (tagName === "image") {
      const href = node.getAttribute("l:href") || node.getAttribute("xlink:href")
      if (href) {
        const binaryId = href.replace("#", "")
        const binaries = Array.from(doc.querySelectorAll("binary"))
        const binary = binaries.find(b => b.getAttribute("id") === binaryId || b.id === binaryId)

        if (binary) {
          const contentType = binary.getAttribute("content-type") || "image/jpeg"
          const base64 = binary.textContent?.replace(/\s/g, "")
          if (base64) {
            paragraphs.push(`IMG:data:${contentType};base64,${base64}`)
          }
        }
      }
    } else if (tagName === "title") {
      // Пропускаем заголовки - они уже обработаны родителем
    } else if (tagName === "section") {
      // Обрабатываем вложенные элементы секции
      node.childNodes.forEach((child) => {
        if (child.nodeType === 1) processNode(child as Element)
      })
    } else {
      // Для остальных контейнерных элементов - ныряем глубже
      node.childNodes.forEach((child) => {
        if (child.nodeType === 1) processNode(child as Element)
      })
    }
  }

  element.childNodes.forEach((child) => {
    if (child.nodeType === 1) processNode(child as Element)
  })

  return paragraphs.join("\n\n")
}

export function isFB2File(filename: string): boolean {
  return filename.toLowerCase().endsWith(".fb2")
}
