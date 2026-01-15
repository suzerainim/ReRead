import { type NextRequest, NextResponse } from "next/server"

export async function GET(request: NextRequest) {
    const searchParams = request.nextUrl.searchParams
    const term = searchParams.get("term")

    if (!term) {
        return NextResponse.json({ error: "No term provided" }, { status: 400 })
    }

    try {
        const isLongPhrase = term.split(/\s+/).length > 3

        // 1. Try to find Wikipedia URL and IMAGE for reference
        const lang = /^[a-zA-Z0-9\s]+$/.test(term) ? "en" : "ru"
        let wikiUrl = `https://${lang}.wikipedia.org/wiki/${encodeURIComponent(term)}`
        let imageUrl: string | undefined

        // Search for title and extract info
        // Search for title and extract info
        const wikiSearchResponse = await fetch(`https://${lang}.wikipedia.org/w/api.php?action=query&generator=search&gsrsearch=${encodeURIComponent(term)}&gsrlimit=1&prop=extracts|pageimages|info&piprop=thumbnail&pithumbsize=600&inprop=url&exintro=1&explaintext=1&format=json&origin=*`)
        const wikiSearchData = await wikiSearchResponse.json()

        let wikiExtract: string | null = null

        let wikiTitle = term;

        if (wikiSearchData?.query?.pages) {
            const pageId = Object.keys(wikiSearchData.query.pages)[0]
            const page = wikiSearchData.query.pages[pageId]
            if (page.title) wikiTitle = page.title
            if (page.fullurl) wikiUrl = page.fullurl
            if (page.thumbnail?.source) imageUrl = page.thumbnail.source
            if (page.extract) wikiExtract = page.extract
        } else {
            // Fallback to opensearch if generator search fails
            const wikiOpensearchResponse = await fetch(`https://${lang}.wikipedia.org/w/api.php?action=opensearch&search=${encodeURIComponent(term)}&limit=1&format=json&origin=*`)
            const wikiOpensearchData = await wikiOpensearchResponse.json()
            if (wikiOpensearchData && wikiOpensearchData[1] && wikiOpensearchData[1][0]) {
                wikiTitle = wikiOpensearchData[1][0] // Title is usually at index 1
            }
            if (wikiOpensearchData && wikiOpensearchData[3] && wikiOpensearchData[3][0]) {
                wikiUrl = wikiOpensearchData[3][0]
                // Opensearch might return description in index 2
                if (wikiOpensearchData[2] && wikiOpensearchData[2][0]) {
                    wikiExtract = wikiOpensearchData[2][0]
                }
            }
        }

        // 2. Use AI to generate multiple interpretations
        const OPENROUTER_API_KEY = process.env.OPENROUTER_API_KEY
        const targetLang = searchParams.get("lang") || "ru"

        const systemPrompts: Record<string, string> = {
            ru: `ТЫ — ВЫДАЮЩИЙСЯ РУССКИЙ ФИЛОЛОГ. РАЗЪЯСНИ ${isLongPhrase ? 'СМЫСЛ ФРАЗЫ' : 'ЗНАЧЕНИЕ ТЕРМИНА'} СТРОГО НА РУССКОМ.
            1. "classic": академическое определение/этимология.
            2. "modern": простое объяснение или пример.
            JSON: {"classic": "...", "modern": "..."}`,
            uk: `ТИ — ВИДАТНИЙ УКРАЇНСЬКИЙ ФІЛОЛОГ. РОЗТЛУМАЧ ${isLongPhrase ? 'СЕНС ФРАЗИ' : 'ЗНАЧЕННЯ ТЕРМІНА'} СУВОРО УКРАЇНСЬКОЮ МОВОЮ.
            1. "classic": академічне визначення/етимологія.
            2. "modern": просте пояснення або приклад.
            JSON: {"classic": "...", "modern": "..."}`,
            en: `YOU ARE A DISTINGUISHED ENGLISH PHILOLOGIST. EXPLAIN THE ${isLongPhrase ? 'PHRASE MEANING' : 'TERM MEANING'} STRICTLY IN ENGLISH.
            1. "classic": academic definition/etymology.
            2. "modern": simple explanation or example.
            JSON: {"classic": "...", "modern": "..."}`
        }

        const currentPrompt = systemPrompts[targetLang] || systemPrompts.ru

        // Models to try in order
        const MODELS = [
            "google/gemini-2.0-flash-exp:free",
            "mistralai/mistral-7b-instruct:free",
            "open-theory/google-gemini-2.0-flash-lite-preview-02-05:free"
        ]

        let aiExtract: any = null

        for (const model of MODELS) {
            try {
                const aiResponse = await fetch("https://openrouter.ai/api/v1/chat/completions", {
                    method: "POST",
                    headers: {
                        "Content-Type": "application/json",
                        "Authorization": `Bearer ${OPENROUTER_API_KEY}`,
                        "HTTP-Referer": "https://active-reader.app",
                        "X-Title": "ActiveReader"
                    },
                    body: JSON.stringify({
                        model: model,
                        messages: [
                            {
                                role: "system",
                                content: currentPrompt
                            },
                            {
                                role: "user",
                                content: `TERM: "${term}"`
                            }
                        ],
                        response_format: { type: "json_object" },
                        temperature: 0.7
                    })
                })

                if (!aiResponse.ok) {
                    console.error(`Model ${model} failed with status: ${aiResponse.status} ${aiResponse.statusText}`);
                    continue;
                }

                const aiData = await aiResponse.json()
                const rawContent = aiData.choices?.[0]?.message?.content

                if (!rawContent) {
                    console.error(`Model ${model} returned no content.`);
                    continue;
                }

                const parsed = JSON.parse(rawContent)
                if (parsed.classic && parsed.modern) {
                    aiExtract = {
                        classic: parsed.classic.replace(/[\u4e00-\u9fa5]/g, '').trim(),
                        modern: parsed.modern.replace(/[\u4e00-\u9fa5]/g, '').trim()
                    }
                    if (aiExtract.classic.length > 5) break
                } else {
                    console.error(`Model ${model} returned incomplete JSON: ${rawContent}`);
                }
            } catch (err) {
                console.error(`Model ${model} failed:`, err)
                continue
            }
        }

        const fallbacks: Record<string, any> = {
            ru: {
                classic: "Академическое определение временно недоступно.",
                modern: "Живое объяснение недоступно."
            },
            uk: {
                classic: "Академічне визначення тимчасово недоступне.",
                modern: "Живе пояснення недоступне."
            },
            en: {
                classic: "Academic definition is temporarily unavailable.",
                modern: "Simple explanation is unavailable."
            }
        }

        const interpretations = aiExtract || {
            classic: wikiExtract || (fallbacks[targetLang]?.classic || fallbacks.ru.classic),
            modern: wikiExtract
                ? (targetLang === "ru"
                    ? "🤖 AI-анализ временно недоступен. Вот определение из Википедии:\n\n" + wikiExtract
                    : "🤖 AI analysis unavailable. Here is the Wikipedia definition:\n\n" + wikiExtract)
                : (fallbacks[targetLang]?.modern || fallbacks.ru.modern)
        }

        return NextResponse.json({
            title: wikiTitle.length > 35 ? wikiTitle.slice(0, 32) + "..." : (wikiTitle.charAt(0).toUpperCase() + wikiTitle.slice(1)),
            classic: interpretations.classic,
            modern: interpretations.modern,
            url: wikiUrl,
            image: imageUrl
        })

    } catch (error) {
        console.error("Wiki lookup error:", error)
        return NextResponse.json({ error: "Failed to fetch definition" }, { status: 500 })
    }
}
