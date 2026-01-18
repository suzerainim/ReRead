import { NextRequest, NextResponse } from "next/server"

import { createClient } from "@/lib/supabase/server"

export async function POST(req: NextRequest) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()

  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
  }

  let apiKey = process.env.ELEVENLABS_API_KEY?.trim() || ""
  apiKey = apiKey.replace(/^["']|["']$/g, '')
  if (apiKey.startsWith("sk_")) apiKey = apiKey.substring(3)

  if (!apiKey) {
    return NextResponse.json({ error: "ElevenLabs API Key is missing" }, { status: 500 })
  }

  try {
    const { text, voiceId = "21m00Tcm4TlvDq8ikWAM" } = await req.json()
    if (!text) return NextResponse.json({ error: "Text required" }, { status: 400 })

    const response = await fetch(`https://api.elevenlabs.io/v1/text-to-speech/${voiceId}/stream/with-timestamps`, {
      method: "POST",
      headers: {
        "Accept": "application/json",
        "Content-Type": "application/json",
        "xi-api-key": apiKey,
      },
      body: JSON.stringify({
        text: text,
        model_id: "eleven_flash_v2_5",
        voice_settings: {
          stability: 0.5,
          similarity_boost: 0.75,
        }
      }),
    })

    if (!response.ok) {
      const errorText = await response.text()
      return NextResponse.json({ error: "ElevenLabs API Error", message: errorText }, { status: response.status })
    }

    const reader = response.body?.getReader()
    if (!reader) throw new Error("Could not get reader")

    // Collect all audio chunks as raw bytes to avoid base64 corruption
    const audioChunks: Uint8Array[] = []
    const alignment = {
      char_start_times_ms: [] as number[],
      char_end_times_ms: [] as number[],
      chars: [] as string[]
    }

    const decoder = new TextDecoder()
    let buffer = ""

    while (true) {
      const { done, value } = await reader.read()
      if (done) break

      buffer += decoder.decode(value, { stream: true })
      const lines = buffer.split("\n")
      buffer = lines.pop() || ""

      for (const line of lines) {
        if (!line.trim()) continue
        try {
          const chunk = JSON.parse(line)
          if (chunk.audio_base64) {
            // Decode base64 to bytes immediately to ensure audio integrity
            const binaryString = atob(chunk.audio_base64)
            const bytes = new Uint8Array(binaryString.length)
            for (let i = 0; i < binaryString.length; i++) {
              bytes[i] = binaryString.charCodeAt(i)
            }
            audioChunks.push(bytes)
          }
          if (chunk.alignment) {
            alignment.char_start_times_ms.push(...chunk.alignment.char_start_times_ms)
            alignment.char_end_times_ms.push(...chunk.alignment.char_end_times_ms)
            alignment.chars.push(...chunk.alignment.chars)
          }
        } catch (e) {
          // Chunk might be incomplete, but usually atob will fail if joined incorrectly
        }
      }
    }

    // Join all audio chunks into one large byte array
    const totalLength = audioChunks.reduce((acc, chunk) => acc + chunk.length, 0)
    const resultAudio = new Uint8Array(totalLength)
    let offset = 0
    for (const chunk of audioChunks) {
      resultAudio.set(chunk, offset)
      offset += chunk.length
    }

    // HIGH-PERFORMANCE: Use Buffer instead of slow string manipulation
    const finalBase64 = Buffer.from(resultAudio).toString('base64')

    return NextResponse.json({
      audio_base64: finalBase64,
      alignment: alignment
    })

  } catch (error: any) {
    console.error("TTS Server Error:", error)
    return NextResponse.json({ error: "Internal Server Error", details: error.message }, { status: 500 })
  }
}
