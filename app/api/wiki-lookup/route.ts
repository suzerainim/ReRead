import { type NextRequest, NextResponse } from "next/server"

export async function GET(request: NextRequest) {
    const searchParams = request.nextUrl.searchParams
    const term = searchParams.get("term")

    if (!term) {
        return NextResponse.json({ error: "No term provided" }, { status: 400 })
    }

    try {
        const isLongPhrase = term.split(/\s+/).length > 3

        // 1. Try to find Wikipedia URL for reference
        const lang = /^[a-zA-Z0-9\s]+$/.test(term) ? "en" : "ru"
        let wikiUrl = `https://${lang}.wikipedia.org/wiki/${encodeURIComponent(term)}`

        // Quick check for Wikipedia sanity
        const wikiSearchResponse = await fetch(`https://${lang}.wikipedia.org/w/api.php?action=opensearch&search=${encodeURIComponent(term)}&limit=1&format=json&origin=*`)
        const wikiSearchData = await wikiSearchResponse.json()
        if (wikiSearchData && wikiSearchData[3] && wikiSearchData[3][0]) {
            wikiUrl = wikiSearchData[3][0]
        }

        // 2. Use AI to generate multiple interpretations
        const OPENROUTER_API_KEY = process.env.OPENROUTER_API_KEY
        const TEMP_MODEL = "google/gemini-2.0-flash-exp:free"

        const isForbidden = (text: string) => /[\u4e00-\u9fa5]/.test(text)
        const sanitize = (text: string) => text.replace(/[\u4e00-\u9fa5]/g, '').trim()

        const isCyrillic = (text: string) => /[а-яА-ЯёЁ]/.test(text)
        let aiExtract: any = null
        let attempts = 0
        const maxAttempts = 2 // Reduced for speed

        while (attempts < maxAttempts) {
            attempts++
            const aiResponse = await fetch("https://openrouter.ai/api/v1/chat/completions", {
                method: "POST",
                headers: {
                    "Content-Type": "application/json",
                    "Authorization": `Bearer ${OPENROUTER_API_KEY}`,
                    "HTTP-Referer": "https://active-reader.app",
                    "X-Title": "ActiveReader"
                },
                body: JSON.stringify({
                    model: TEMP_MODEL,
                    messages: [
                        {
                            role: "system",
                            content: `ТЫ — ВЫДАЮЩИЙСЯ РУССКИЙ ФИЛОЛОГ И ЭНЦИКЛОПЕДИСТ. 
                            ТВОЯ ЗАДАЧА: кратко объяснить ${isLongPhrase ? 'смысл фразы' : 'значение термина'} СТРОГО НА РУССКОМ ЯЗЫКЕ.
                            
                            ПРАВИЛА:
                            1. ИСПОЛЬЗУЙ КИРИЛЛИЦУ.
                            2. ОПРЕДЕЛЕНИЯ ДОЛЖНЫ БЫТЬ ПОНЯТНЫМИ И ЕМКИМИ.
                            3. ${isLongPhrase ? 'Для фразы дай: "classic" — общий смысл, "modern" — контекст или пример.' : 'Для слова дай: "classic" — академическое определение, "modern" — современное употребление.'}
                            4. ЗАПРЕЩЕНО использовать иероглифы.
                            
                            Верни ответ в СТРОГОМ формате JSON: {"classic": "...", "modern": "..."}`
                        },
                        {
                            role: "user",
                            content: `ОБЪЯСНИ ${isLongPhrase ? 'ФРАЗУ' : 'ТЕРМИН'}: "${term}". ПИСАТЬ ТОЛЬКО НА РУССКОМ.`
                        }
                    ],
                    response_format: { type: "json_object" },
                    temperature: 0.6
                })
            })

            const aiData = await aiResponse.json()
            const rawContent = aiData.choices?.[0]?.message?.content || "{}"

            try {
                const parsed = JSON.parse(rawContent)
                const classic = sanitize(parsed.classic || "")
                const modern = sanitize(parsed.modern || "")

                // Success if we have substantial text and no Chinese chars
                const isSubstantial = classic.length > 10 && modern.length > 10

                if (isSubstantial && isCyrillic(classic) && !isForbidden(classic)) {
                    aiExtract = { classic, modern }
                    break
                }
            } catch (e) {
                console.error("Parse error:", e)
            }
        }

        const interpretations = aiExtract || {
            classic: "Академическое определение временно недоступно. Попробуйте другой запрос.",
            modern: "Живой контекст временно недоступно. Попробуйте другой запрос."
        }

        return NextResponse.json({
            title: term.length > 30 ? term.slice(0, 27) + "..." : (term.charAt(0).toUpperCase() + term.slice(1)),
            classic: interpretations.classic,
            modern: interpretations.modern,
            url: wikiUrl
        })

    } catch (error) {
        console.error("Wiki lookup error:", error)
        return NextResponse.json({ error: "Failed to fetch definition" }, { status: 500 })
    }
}
