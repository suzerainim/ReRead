// FB2 Parser - FBReader-style image handling with dictionary

export interface FB2Book {
  title: string
  author: string
  chapters: FB2Chapter[]
  cover?: string
  images: Map<string, string> // NEW: Image dictionary (id -> data:image URL)
}

export interface FB2Chapter {
  title: string
  content: string
}

export function parseFB2(xmlString: string): FB2Book {
  const parser = new DOMParser()
  const doc = parser.parseFromString(xmlString, "text/xml")

  // ========================================
  // PHASE 1: Extract ALL images into dictionary (FBReader approach)
  // ========================================
  const images = new Map<string, string>()
  const binaries = doc.querySelectorAll("binary")

  console.log(`[FB2] Found ${binaries.length} binary images`)

  binaries.forEach(binary => {
    const id = binary.getAttribute("id") || binary.id
    const contentType = binary.getAttribute("content-type") || "image/jpeg"
    const base64 = binary.textContent?.replace(/\s/g, "") || ""

    if (id && base64.length > 100) {
      images.set(id, `data:${contentType};base64,${base64}`)
      console.log(`[FB2] Loaded: ${id} (${Math.round(base64.length / 1024)}KB)`)
    }
  })

  // Get book info
  const titleInfo = doc.querySelector("title-info")
  const title = titleInfo?.querySelector("book-title")?.textContent || "Без названия"

  const authorNode = titleInfo?.querySelector("author")
  const firstName = authorNode?.querySelector("first-name")?.textContent || ""
  const lastName = authorNode?.querySelector("last-name")?.textContent || ""
  const author = `${firstName} ${lastName}`.trim() || "Неизвестный автор"

  // Get cover from dictionary
  const coverpageImage = titleInfo?.querySelector("coverpage image")
  let cover: string | undefined
  if (coverpageImage) {
    const href = coverpageImage.getAttribute("l:href") || coverpageImage.getAttribute("xlink:href")
    if (href) {
      cover = images.get(href.replace("#", ""))
    }
  }

  // Parse chapters
  const body = doc.querySelector("body")
  const chapters: FB2Chapter[] = []

  // Aggressive base64 detector to catch any leaks
  const BASE64_CLEANER = /([A-Za-z0-9+/=]{100,})/g;

  if (body) {
    const sections = body.querySelectorAll(":scope > section")

    if (sections.length > 0) {
      sections.forEach((section, index) => {
        const chapterTitle = section.querySelector("title")?.textContent?.trim() || `Глава ${index + 1}`
        let content = extractTextFromSection(section, images)

        // Final safety cleanup: remove any string longer than 100 chars that looks like base64
        // (unless it's already an IMAGE marker)
        content = content.replace(BASE64_CLEANER, (match) => {
          if (match.startsWith("[[IMAGE:")) return match;
          return "[REMOVED_BASE64_GARBAGE]";
        });

        if (content.trim()) {
          chapters.push({ title: chapterTitle, content })
        }
      })
    } else {
      let content = extractTextFromSection(body, images)
      content = content.replace(BASE64_CLEANER, (match) => {
        if (match.startsWith("[[IMAGE:")) return match;
        return "[REMOVED_BASE64_GARBAGE]";
      });
      chapters.push({ title: "Текст", content })
    }
  }

  if (chapters.length === 0) {
    const allText = doc.querySelector("body")?.textContent || doc.documentElement.textContent || ""
    chapters.push({ title: "Текст", content: allText })
  }

  // Cleanup DOM tree to free memory IMMEDIATELY
  (doc as any) = null;

  console.log(`[FB2] Parsed ${chapters.length} chapters, ${images.size} images. Heap optimized.`);

  return { title, author, chapters, cover, images }
}

function extractTextFromSection(element: Element, images: Map<string, string>): string {
  const paragraphs: string[] = []

  const processNode = (node: Element) => {
    const tagName = node.tagName.toLowerCase().split(":").pop() || ""

    const textTags = ["p", "v", "subtitle", "text-author", "cite", "stanza", "epigraph", "poem"]

    if (textTags.includes(tagName)) {
      const text = node.textContent?.trim()
      if (text && text.length > 0) {
        // Prevent accidental base64 capture inside text nodes
        if (text.length < 5000) {
          paragraphs.push(text)
        }
      }
    } else if (tagName === "empty-line") {
      paragraphs.push("")
    } else if (tagName === "image") {
      // ========================================
      // KEY: Use SHORT marker instead of full base64!
      // ========================================
      const href = node.getAttribute("l:href") || node.getAttribute("xlink:href")
      if (href) {
        const imageId = href.replace("#", "")

        if (images.has(imageId)) {
          paragraphs.push(`[[IMAGE:${imageId}]]`) // ~20 bytes marker!
        }
      }
    } else {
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
