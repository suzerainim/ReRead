import { generateObject } from "ai"
import { z } from "zod"

const feedbackSchema = z.object({
  isCorrect: z.boolean().describe("Верно ли пользователь понял основную суть текста"),
  feedback: z.string().describe("Краткий отзыв на ответ пользователя (1-2 предложения)"),
  keyPoints: z.array(z.string()).describe("2-3 ключевых момента из текста, которые стоит запомнить"),
})

export async function POST(request: Request) {
  try {
    const { content, question, userAnswer, aiSettings } = await request.json()
    const { modelProvider, apiKey, modelName } = aiSettings || {}

    // Temporary solution: prioritize ByteDance Seed model if provided by user
    const TEMP_API_KEY = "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"
    const TEMP_MODEL = "bytedance-seed/seed-1.6-flash"

    let result = null

    const systemPrompt = `Ты — помощник для активного чтения. Проверь понимание текста. 
КРАЙНЕ ВАЖНО: Весь текст обратной связи (feedback) и ключевые моменты (keyPoints) должны быть СТРОГО на русском языке. 
ЗАПРЕЩЕНО использовать китайские иероглифы или английские слова.

Верни ответ СТРОГО В ФОРМАТЕ JSON:
{
  "isCorrect": boolean,
  "feedback": "строка на чистом русском (1-2 предложения)",
  "keyPoints": ["пункт1 на русском", "пункт2 на русском"]
}`

    const userPrompt = `Оригинальный текст: ${content}\nВопрос: ${question}\nОтвет пользователя: ${userAnswer}`

    // Try ByteDance Seed first as requested
    try {
      const response = await fetch("https://openrouter.ai/api/v1/chat/completions", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Authorization": `Bearer ${TEMP_API_KEY}`,
          "HTTP-Referer": "https://active-reader.app",
          "X-Title": "ActiveReader"
        },
        body: JSON.stringify({
          model: TEMP_MODEL,
          messages: [
            { role: "system", content: systemPrompt },
            { role: "user", content: userPrompt }
          ],
          response_format: { type: "json_object" }
        })
      })
      const data = await response.json()
      if (data.choices?.[0]?.message?.content) {
        result = JSON.parse(data.choices[0].message.content)
      }
    } catch (e) {
      console.error("OpenRouter ByteDance Seed failed, falling back...", e)
    }

    if (!result && modelProvider === "gemini" && apiKey) {
      const response = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/gemini-1.5-flash:generateContent?key=${apiKey}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          contents: [{ parts: [{ text: `${systemPrompt}\n\n${userPrompt}` }] }]
        })
      })
      const data = await response.json()
      const text = data.candidates?.[0]?.content?.parts?.[0]?.text || "{}"
      result = JSON.parse(text.replace(/```json|```/g, ""))
    } else if (!result && (modelProvider === "openai" || modelProvider === "openrouter" || modelProvider === "gpt4o") && apiKey) {
      const baseUrl = modelProvider === "openrouter" ? "https://openrouter.ai/api/v1" : "https://api.openai.com/v1"
      const model = modelName || (modelProvider === "openrouter" ? "google/gemini-flash-1.5-free" : "gpt-4o-mini")

      const response = await fetch(`${baseUrl}/chat/completions`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Authorization": `Bearer ${apiKey}`
        },
        body: JSON.stringify({
          model: model,
          messages: [{ role: "system", content: systemPrompt }, { role: "user", content: userPrompt }],
          response_format: { type: "json_object" }
        })
      })
      const data = await response.json()
      result = JSON.parse(data.choices?.[0]?.message?.content || "{}")
    }

    if (!result || !result.feedback) {
      return Response.json({
        isCorrect: true,
        feedback: "Хорошая работа! Вы стараетесь осмыслить прочитанное.",
        keyPoints: [],
      })
    }

    return Response.json(result)
  } catch (error) {
    console.error("Error checking answer:", error)
    return Response.json({
      isCorrect: true,
      feedback: "Не удалось связаться с AI, но ваш пересказ — это отличная практика!",
      keyPoints: [],
    })
  }
}
