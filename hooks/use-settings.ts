"use client"

import { useState, useEffect, useCallback } from 'react'

export type Language = 'ru' | 'uk' | 'en'
export type Theme = 'light' | 'dark' | 'sepia' | 'night-plus'

export interface ReaderSettings {
    fontSize: number
    lineHeight: number
    fontFamily: string
    fontWeight: number
    theme: Theme
    wordsPerPage: number
    dailyGoalMinutes: number
    scrollMode: boolean
    twoColumns: boolean
    pageTurnAnimation: boolean
    showPerformance: boolean
    language: Language
    // AI Settings
    modelProvider: string
    apiKey: string
    modelName: string
    autoSummarize: boolean
    summaryLength: 'short' | 'medium' | 'detailed'
    promptStyle: string
    summaryTone: string
    minWordsForSummary: number
    // Hotkeys
    hotkeys: Record<string, string>
}

const DEFAULT_SETTINGS: ReaderSettings = {
    fontSize: 18,
    lineHeight: 1.6,
    fontFamily: 'serif',
    fontWeight: 400,
    theme: 'dark',
    wordsPerPage: 300,
    dailyGoalMinutes: 30,
    scrollMode: true,
    twoColumns: false,
    pageTurnAnimation: false,
    showPerformance: false,
    language: 'ru',
    modelProvider: 'gemini',
    apiKey: '',
    modelName: '',
    autoSummarize: false,
    summaryLength: 'medium',
    promptStyle: 'standard',
    summaryTone: 'educational',
    minWordsForSummary: 500,
    hotkeys: {
        nextPage: 'ArrowRight',
        prevPage: 'ArrowLeft',
        search: 'f',
        bookmark: 'b',
        settings: 's',
        toc: 'm',
        notes: 'n',
        pause: 'p',
    }
}

const STORAGE_KEY = 'reread_unified_settings'

export function useSettings() {
    const [settings, setSettings] = useState<ReaderSettings>(DEFAULT_SETTINGS)
    const [isLoaded, setIsLoaded] = useState(false)

    // Load from localStorage
    useEffect(() => {
        const saved = localStorage.getItem(STORAGE_KEY)
        if (saved) {
            try {
                const parsed = JSON.parse(saved)
                // Merge with defaults to ensure all keys exist
                setSettings({ ...DEFAULT_SETTINGS, ...parsed })
            } catch (e) {
                console.error('[useSettings] Failed to parse settings', e)
            }
        }
        setIsLoaded(true)
    }, [])

    // Sync with AI and Reader legacy keys for backward compatibility
    useEffect(() => {
        if (!isLoaded) return
        const legacyReader = localStorage.getItem('reader_settings')
        if (legacyReader) {
            try {
                const parsed = JSON.parse(legacyReader)
                setSettings(prev => ({ ...prev, ...parsed }))
                localStorage.removeItem('reader_settings')
                console.log('[useSettings] Migrated legacy reader_settings')
            } catch (e) { }
        }
    }, [isLoaded])

    const updateSettings = useCallback((newSettings: Partial<ReaderSettings>) => {
        setSettings(prev => {
            const updated = { ...prev, ...newSettings }
            localStorage.setItem(STORAGE_KEY, JSON.stringify(updated))
            return updated
        })
    }, [])

    return { settings, updateSettings, isLoaded }
}
