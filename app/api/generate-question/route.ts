import { generateText } from "ai"

export async function POST(request: Request) {
  try {
    const { content, aiSettings } = await request.json()
    const { modelProvider, apiKey, modelName } = aiSettings || {}

    // Environment variables for models
    const OPENROUTER_API_KEY = process.env.OPENROUTER_API_KEY
    const TEMP_MODEL = "google/gemini-2.0-flash-exp:free"

    let text = ""

    // Try Gemini 2.0 via OpenRouter first
    try {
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
              content: "Ты — выдающийся методист и эксперт по активному чтению. Твоя задача: проанализировать фрагмент текста и создать ОДИН глубокий, конкретный вопрос на РУССКОМ языке. \n\nПРАВИЛА:\n- Вопрос должен проверять не просто память, а понимание сути и связей.\n- Используй ТОЛЬКО чистый русский язык (кириллицу).\n- Никаких китайских иероглифов или латиницы.\n- Ответ на вопрос должен требовать осмысленного пересказа."
            },
            { role: "user", content: `Текст для анализа:\n${content}\n\nСформулируй глубокий вопрос на пересказ:` }
          ],
          temperature: 0.7
        })
      })
      const data = await response.json()
      if (data.choices?.[0]?.message?.content) {
        text = data.choices[0].message.content
      }
    } catch (e) {
      console.error("OpenRouter ByteDance Seed failed, falling back...", e)
    }

    if (!text && modelProvider === "gemini" && apiKey) {
      // Direct call to Gemini API for better compatibility
      const response = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/gemini-1.5-flash:generateContent?key=${apiKey}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          contents: [{ parts: [{ text: `Ты помощник для активного чтения. Фрагмент текста: ${content}\n\nЗАДАЧА: Создай один конкретный вопрос на русском языке про событие или действие в этом тексте, требующий пересказа. Начни сразу с вопроса.` }] }]
        })
      })
      const data = await response.json()
      text = data.candidates?.[0]?.content?.parts?.[0]?.text || ""
    } else if (!text && (modelProvider === "openai" || modelProvider === "openrouter" || modelProvider === "gpt4o") && apiKey) {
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
          messages: [{ role: "system", content: "Ты помощник для активного чтения. Создавай конкретные вопросы на понимание текста на русском языке." }, { role: "user", content: `Текст: ${content}\n\nСоздай конкретный вопрос на пересказ по этому фрагменту.` }]
        })
      })
      const data = await response.json()
      text = data.choices?.[0]?.message?.content || ""
    }

    if (!text) {
      // Fallback or internal model if no key provided
      // For now, simple static fallback if no keys work
      text = "Перескажите основные события из прочитанного фрагмента своими словами."
    }

    return Response.json({ question: text.trim() })
  } catch (error) {
    console.error("Error generating question:", error)
    return Response.json({
      question: "Перескажите основные события из прочитанного фрагмента своими словами.",
    })
  }
}
