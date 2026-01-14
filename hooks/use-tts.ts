"use client"

import { useState, useRef, useCallback, useEffect } from "react"

export interface SystemVoice {
    id: string;
    name: string;
    lang: string;
    isSystem: boolean;
}

export interface Alignment {
    char_start_times_ms: number[];
    char_end_times_ms: number[];
    chars: string[];
}

export type TempoMode = 'off' | 'linear' | 'step' | 'smooth'

/**
 * Sync Correction: 
 * AUDIO_LATENCY_COMPENSATION - amount of ms to "look ahead" in the timestamps
 * to match the perceived audio. Hardware/Bluetooth/OS usually add 100-250ms of lag.
 */
const AUDIO_LATENCY_COMPENSATION = 850;

function sanitizeForSpeech(text: string): string {
    return text
        .replace(/[&*#@^|\\<>]/g, ' ')
        .replace(/\s+/g, ' ')
        .trim();
}

export function useTTS() {
    const [isPlaying, setIsPlaying] = useState(false)
    const [isBuffering, setIsBuffering] = useState(false)
    const [error, setError] = useState<string | null>(null)
    const [useFallback, setUseFallback] = useState(false)
    const [currentCharIndex, setCurrentCharIndex] = useState(-1)
    const [availableVoices, setAvailableVoices] = useState<SystemVoice[]>([])
    const [lastAudioUrl, setLastAudioUrl] = useState<string | null>(null)
    const [playbackRate, setPlaybackRate] = useState(1.0)
    const [tempoMode, setTempoMode] = useState<TempoMode>('off')

    const onCompleteRef = useRef<(() => void) | null>(null)
    const audioRef = useRef<HTMLAudioElement | null>(null)
    const synthRef = useRef<SpeechSynthesis | null>(null)
    const lastParams = useRef<{ text: string; voiceId?: string } | null>(null)
    const alignmentRef = useRef<Alignment | null>(null)
    const rAFRef = useRef<number | null>(null)
    const lastPushedIndex = useRef<number>(-1)
    const internalCharIndex = useRef<number>(0)
    const isInternallyRestarting = useRef<boolean>(false)

    useEffect(() => {
        if (typeof window !== "undefined" && !audioRef.current) {
            audioRef.current = new Audio()
        }
        return () => {
            if (rAFRef.current) cancelAnimationFrame(rAFRef.current)
        }
    }, [])

    const stop = useCallback(() => {
        isInternallyRestarting.current = false
        if (audioRef.current) {
            audioRef.current.pause()
            audioRef.current.src = ""
        }
        if (synthRef.current) {
            synthRef.current.cancel()
        }
        if (rAFRef.current) cancelAnimationFrame(rAFRef.current)

        setIsPlaying(false)
        setIsBuffering(false)
        setCurrentCharIndex(-1)
        lastPushedIndex.current = -1
        alignmentRef.current = null
        internalCharIndex.current = 0
    }, [])

    const getTargetRate = useCallback((charIdx: number) => {
        if (tempoMode === 'off' || tempoMode === 'linear') return playbackRate
        const text = lastParams.current?.text || ""
        const word = text.slice(charIdx).split(/\s+/)[0] || ""
        if (tempoMode === 'smooth') {
            const lengthFactor = word.length > 8 ? 0.85 : word.length < 4 ? 1.15 : 1.0
            return playbackRate * lengthFactor
        }
        return playbackRate
    }, [playbackRate, tempoMode])

    const startTrackingProgress = useCallback(() => {
        if (rAFRef.current) cancelAnimationFrame(rAFRef.current)

        const track = () => {
            if (!audioRef.current || !alignmentRef.current || audioRef.current.paused) return

            // Apply AUDIO_LATENCY_COMPENSATION to make the highlight feel "tighter"
            // We search for what the user SHOULD be hearing now, accounting for processing delay.
            // FIXED: Multiply currentTime by playbackRate to match ElevenLabs original timestamps
            const effectiveRate = audioRef.current.playbackRate || 1.0
            const currentTimeMs = (audioRef.current.currentTime * effectiveRate * 1000) + AUDIO_LATENCY_COMPENSATION
            const alignment = alignmentRef.current

            let low = 0, high = alignment.char_start_times_ms.length - 1
            let foundIndex = -1

            while (low <= high) {
                let mid = Math.floor((low + high) / 2)
                if (currentTimeMs >= alignment.char_start_times_ms[mid]) {
                    foundIndex = mid
                    low = mid + 1
                } else {
                    high = mid - 1
                }
            }

            if (foundIndex !== -1 && foundIndex !== lastPushedIndex.current) {
                lastPushedIndex.current = foundIndex
                setCurrentCharIndex(foundIndex)

                if (tempoMode === 'smooth' && audioRef.current) {
                    const target = getTargetRate(foundIndex)
                    if (Math.abs(audioRef.current.playbackRate - target) > 0.02) {
                        audioRef.current.playbackRate = target
                    }
                }
            }
            rAFRef.current = requestAnimationFrame(track)
        }
        rAFRef.current = requestAnimationFrame(track)
    }, [tempoMode, getTargetRate])

    const playFallback = useCallback((text: string, voiceURI?: string, offset = 0) => {
        if (!synthRef.current) return
        isInternallyRestarting.current = (offset > 0)
        synthRef.current.cancel()

        const remainingText = text.slice(offset)
        if (!remainingText.trim()) {
            if (onCompleteRef.current) onCompleteRef.current()
            return
        }

        const utterance = new SpeechSynthesisUtterance(remainingText)
        const voices = synthRef.current.getVoices()
        let voice = voices.find(v => v.voiceURI === voiceURI)

        if (!voice) {
            // Explicit check for our virtual "Auto-UA" ID or any UA markers
            const isUA = voiceURI === "system-ua-auto" || voiceURI?.toLowerCase().includes("uk") || text.match(/[ґєії]/i)
            if (isUA) {
                // Try to find ANY Ukrainian voice
                voice = voices.find(v => v.lang.toLowerCase().startsWith("uk")) ||
                    voices.find(v => v.lang.toLowerCase().includes("uk"))
            }

            if (!voice) {
                voice = voices.find(v => v.lang.toLowerCase().includes("ru")) ||
                    voices.find(v => v.lang.toLowerCase().includes("en")) ||
                    voices[0]
            }
        }

        if (voice) utterance.voice = voice
        utterance.rate = playbackRate
        utterance.pitch = 1.0

        utterance.onboundary = (event) => {
            if (event.name === 'word') {
                const totalIndex = offset + event.charIndex
                internalCharIndex.current = totalIndex
                setCurrentCharIndex(totalIndex)
                if (tempoMode === 'smooth') utterance.rate = getTargetRate(totalIndex)
            }
        }

        utterance.onstart = () => {
            setIsPlaying(true)
            setIsBuffering(false)
            isInternallyRestarting.current = false
        }
        utterance.onend = () => {
            if (!isInternallyRestarting.current) {
                setIsPlaying(false)
                setCurrentCharIndex(-1)
                if (onCompleteRef.current) onCompleteRef.current()
            }
        }
        utterance.onerror = () => {
            setIsPlaying(false)
            setIsBuffering(false)
            isInternallyRestarting.current = false
        }

        synthRef.current.speak(utterance)
    }, [playbackRate, tempoMode, getTargetRate])

    const play = useCallback(async (text: string, voiceId?: string, onComplete?: () => void, forceRetry = false) => {
        if (!text.trim()) return
        isInternallyRestarting.current = false
        lastParams.current = { text, voiceId }
        onCompleteRef.current = onComplete || null

        const isSystemVoice = voiceId === "system-ua-auto" || availableVoices.some(v => v.id === voiceId)

        if (!isSystemVoice && (forceRetry || !useFallback)) {
            stop()
            setIsBuffering(true)
            setError(null)

            try {
                const response = await fetch("/api/tts", {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({ text: text.slice(0, 4000), voiceId }),
                })

                if (!response.ok) {
                    if (response.status === 401) {
                        setUseFallback(true)
                        playFallback(text, voiceId)
                        return
                    }
                    throw new Error("TTS API Error")
                }

                const data = await response.json()
                if (!data.audio_base64) throw new Error("No audio")
                alignmentRef.current = data.alignment

                const blob = new Blob([Uint8Array.from(atob(data.audio_base64), c => c.charCodeAt(0))], { type: "audio/mpeg" })
                const url = URL.createObjectURL(blob)
                setLastAudioUrl(url)
                setUseFallback(false)

                if (audioRef.current) {
                    audioRef.current.src = url
                    audioRef.current.playbackRate = playbackRate
                    audioRef.current.onended = () => {
                        if (isInternallyRestarting.current) return
                        setIsPlaying(false)
                        setCurrentCharIndex(-1)
                        if (rAFRef.current) cancelAnimationFrame(rAFRef.current)
                        if (onCompleteRef.current) onCompleteRef.current()
                    }
                    audioRef.current.play().then(() => {
                        setIsPlaying(true)
                        setIsBuffering(false)
                        startTrackingProgress()
                    }).catch(() => {
                        setIsBuffering(false)
                        playFallback(text, voiceId)
                    })
                }
                return
            } catch (err: any) {
                console.error("ElevenLabs fail:", err)
                setUseFallback(true)
            }
        }
        playFallback(text, voiceId)
    }, [stop, useFallback, playFallback, availableVoices, playbackRate, startTrackingProgress])

    useEffect(() => {
        if (!isPlaying || !lastParams.current) return
        const isSystemVoice = availableVoices.some(v => v.id === lastParams.current?.voiceId)
        if (isSystemVoice) {
            playFallback(lastParams.current.text, lastParams.current.voiceId, internalCharIndex.current)
        } else if (audioRef.current) {
            audioRef.current.playbackRate = getTargetRate(lastPushedIndex.current)
        }
    }, [playbackRate, tempoMode])

    const toggle = useCallback((text: string, voiceId?: string, onComplete?: () => void) => {
        if (isPlaying) stop()
        else play(text, voiceId, onComplete)
    }, [isPlaying, play, stop])

    useEffect(() => {
        if (typeof window !== "undefined") {
            const synth = window.speechSynthesis
            synthRef.current = synth
            const updateVoices = () => {
                const voices = synth.getVoices() || []
                setAvailableVoices(voices.map(v => ({ id: v.voiceURI, name: v.name, lang: v.lang, isSystem: true })))
            }
            updateVoices()
            synth.onvoiceschanged = updateVoices
        }
    }, [])

    return {
        isPlaying, isBuffering, error, play, stop, toggle,
        currentCharIndex, availableVoices, playbackRate, setPlaybackRate,
        tempoMode, setTempoMode, canDownload: !!lastAudioUrl,
        downloadAudio: () => {
            if (lastAudioUrl) {
                const link = document.createElement("a");
                link.href = lastAudioUrl;
                link.download = `reread-audio-${Date.now()}.mp3`;
                link.click();
            }
        }
    }
}
