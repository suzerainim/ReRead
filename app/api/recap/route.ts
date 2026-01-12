import { NextRequest, NextResponse } from "next/server"

export async function POST(request: NextRequest) {
    try {
        const { content } = await request.json()

        // Temporary solution: prioritize ByteDance Seed model if provided by user
        const OPENROUTER_API_KEY = process.env.OPENROUTER_API_KEY
        const TEMP_MODEL = "google/gemini-2.0-flash-exp:free"

        const response = await fetch("https://openrouter.ai/api/v1/chat/completions", {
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
                        content: "Ты — эксперт-литературный аналитик. Твоя единственная задача: проанализировать текст и сделать глубокий, вдохновляющий пересказ на РУССКОМ языке. \n\nКРАЙНЕ ВАЖНО: \n1. Используй ТОЛЬКО русский язык.\n2. КАТЕГОРИЧЕСКИ ЗАПРЕЩЕНО использовать китайские иероглифы, английские слова или любые другие языки.\n3. Пиши чисто и грамотно.\n4. Выдели основные идеи, развитие сюжета и важные детали.\n5. Ответ должен быть структурированным."
                    },
                    {
                        role: "user",
                        content: `Текст для анализа:\n\n${content}\n\nСделай пересказ на чистом русском языке без иероглифов.`
                    }
                ]
            })
        })

        const data = await response.json()
        const summary = data.choices?.[0]?.message?.content || "Не удалось сгенерировать пересказ."

        return NextResponse.json({ summary })
    } catch (error) {
        console.error("Recap error:", error)
        return NextResponse.json({ error: "Failed to generate recap" }, { status: 500 })
    }
}
