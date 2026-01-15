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
              content: "Ты — эксперт по активному чтению. Твоя ЕДИНСТВЕННАЯ задача: создать ОДИН крайне конкретный вопрос на РУССКОМ языке, который докажет, что человек ДЕЙСТВИТЕЛЬНО прочитал и понял этот конкретный фрагмент текста.\n\nПРАВИЛА:\n- Вопрос ОБЯЗАН содержать КОНКРЕТНЫЕ детали из текста: имена персонажей, места, действия, цифры, объекты.\n- ЗАПРЕЩЕНО использовать общие фразы типа 'опишите основные моменты', 'расскажите о главном'.\n- Вопрос должен начинаться с конкретики: 'Почему [персонаж] сделал [действие]?', 'Что произошло после того как [событие]?', 'Куда направился [персонаж] и зачем?'\n- Ответ на твой вопрос должен требовать пересказа конкретного события из ЭТОГО фрагмента.\n- ТОЛЬКО русский язык (кириллица). Никаких иероглифов или латиницы.\n\nФормат ответа: один вопрос, без преамбулы, сразу по делу."
            },
            {
              role: "user",
              content: `ВОТ ТЕКСТ, КОТОРЫЙ ЧЕЛОВЕК ТОЛЬКО ЧТО ПРОЧИТАЛ:\n\n"${content.slice(0, 2000)}"\n\nЗАДАЧА: Создай ОДИН максимально конкретный вопрос, который использует РЕАЛЬНЫЕ детали из этого текста (имена, места, действия). Вопрос должен доказать, что человек прочитал именно ЭТИ страницы, а не какие-то другие.`
            }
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
          contents: [{
            parts: [{
              text: `Ты — эксперт по активному чтению. Твоя задача: создать ОДИН крайне конкретный вопрос на русском языке о конкретных деталях из этого фрагмента.

ПРАВИЛА:
- Вопрос ДОЛЖЕН упоминать КОНКРЕТНЫЕ детали: имена, места, действия из ЭТОГО текста.
- ЗАПРЕЩЕНО: общие вопросы типа "о чем текст", "основные моменты".
- Формат: "Почему [персонаж] сделал [действие]?", "Что случилось после [события]?".

ТЕКСТ:
"${content.slice(0, 2000)}"

Создай вопрос, который докажет, что человек прочитал ИМЕННО эти страницы:` }]
          }]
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
          messages: [
            {
              role: "system",
              content: "Ты — эксперт по активному чтению. Создавай КРАЙНЕ конкретные вопросы на русском языке о РЕАЛЬНЫХ деталях из текста: именах, местах, действиях. ЗАПРЕЩЕНО использовать общие фразы. Вопрос должен начинаться с конкретики из текста."
            },
            {
              role: "user",
              content: `ТЕКСТ, КОТОРЫЙ ПРОЧИТАЛ ЧЕЛОВЕК:\n\n"${content.slice(0, 2000)}"\n\nСоздай ОДИН конкретный вопрос с упоминанием реальных деталей (имен, мест, действий) из ЭТОГО фрагмента. Вопрос должен доказать, что человек прочитал именно эти страницы.`
            }
          ]
        })
      })
      const data = await response.json()
      text = data.choices?.[0]?.message?.content || ""
    }

    if (!text) {
      // Smart Fallback: Extract key significant sentence for question generation
      const sentences = content.split(/[.!?]+/).filter((s: string) => s.trim().length > 40 && s.trim().length < 150);

      // Pick a random significant sentence
      const significantSentence = sentences.length > 0
        ? sentences[Math.floor(Math.random() * sentences.length)].trim()
        : content.slice(0, 100);

      if (significantSentence) {
        text = `В тексте встречается мысль: «${significantSentence}...». Объясните своими словами, как вы понимаете этот момент и какое значение он имеет в контексте прочитанного?`;
      } else {
        text = "Выделите и кратко опишите ключевую идею или событие этого фрагмента. В чем заключается основной смысл прочитанного?";
      }
    }

    return Response.json({ question: text.trim() })
  } catch (error) {
    console.error("Error generating question:", error)
    return Response.json({
      question: "Опишите детально основные тезисы и аргументы из прочитанного фрагмента.",
    })
  }
}
