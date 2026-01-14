import { parseFB2 } from "@/lib/fb2-parser"
import { parseEPUB } from "@/lib/epub-parser"

self.onmessage = async (e: MessageEvent) => {
    const { type, file } = e.data

    try {
        let result
        if (type === 'fb2') {
            // FB2 parsing involves reading text then XML parsing
            const content = await file.text()
            result = parseFB2(content)
        } else if (type === 'epub') {
            // EPUB parsing involves JSZip and XML parsing
            result = await parseEPUB(file)
        }

        self.postMessage({ status: 'success', data: result })
    } catch (err: any) {
        self.postMessage({ status: 'error', error: err.message })
    }
}
