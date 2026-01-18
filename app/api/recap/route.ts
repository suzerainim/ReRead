import { NextRequest, NextResponse } from "next/server"

import { createClient } from "@/lib/supabase/server"

export async function POST(request: NextRequest) {
    try {
        const supabase = await createClient()
        const { data: { user } } = await supabase.auth.getUser()

        if (!user) {
            return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
        }

        const { content, aiSettings } = await request.json()
        const { modelProvider, apiKey, modelName } = aiSettings || {}

        // Use user's key if provided, else fallback to env
        const OPENROUTER_API_KEY = (modelProvider === "openrouter" && apiKey) ? apiKey : process.env.OPENROUTER_API_KEY
        const MODEL = (modelProvider === "openrouter" && modelName) ? modelName : "google/gemini-2.0-flash-exp:free"

        const response = await fetch("https://openrouter.ai/api/v1/chat/completions", {
            method: "POST",
            headers: {
                "Content-Type": "application/json",
                "Authorization": `Bearer ${OPENROUTER_API_KEY}`,
                "HTTP-Referer": "https://active-reader.app",
                "X-Title": "ActiveReader"
            },
            body: JSON.stringify({
                model: MODEL,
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
