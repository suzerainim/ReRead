"use client"

import { useEffect, useState } from "react"
import { Activity } from "lucide-react"

interface PerformanceMetrics {
    fps: number
    memoryUsage: string
    loadTime: number
    renderTime: number
}

export function PerformanceMonitor() {
    const [metrics, setMetrics] = useState<PerformanceMetrics>({
        fps: 0,
        memoryUsage: "N/A",
        loadTime: 0,
        renderTime: 0
    })
    const [isVisible, setIsVisible] = useState(false)

    useEffect(() => {
        let frameCount = 0
        let lastTime = performance.now()
        let animationFrameId: number

        const measureFPS = () => {
            frameCount++
            const currentTime = performance.now()

            if (currentTime >= lastTime + 1000) {
                const fps = Math.round((frameCount * 1000) / (currentTime - lastTime))

                // Get memory usage (if available)
                const memory = (performance as any).memory
                const memoryUsage = memory
                    ? `${Math.round(memory.usedJSHeapSize / 1048576)}MB / ${Math.round(memory.jsHeapSizeLimit / 1048576)}MB`
                    : "N/A"

                // Get page load metrics
                const navigation = performance.getEntriesByType('navigation')[0] as PerformanceNavigationTiming
                const loadTime = navigation ? Math.round(navigation.loadEventEnd - navigation.fetchStart) : 0

                // Get render time
                const paintEntries = performance.getEntriesByType('paint')
                const fcp = paintEntries.find(entry => entry.name === 'first-contentful-paint')
                const renderTime = fcp ? Math.round(fcp.startTime) : 0

                setMetrics({
                    fps,
                    memoryUsage,
                    loadTime,
                    renderTime
                })

                frameCount = 0
                lastTime = currentTime
            }

            animationFrameId = requestAnimationFrame(measureFPS)
        }

        animationFrameId = requestAnimationFrame(measureFPS)

        return () => {
            cancelAnimationFrame(animationFrameId)
        }
    }, [])

    // Keyboard shortcut: Ctrl+Shift+P to toggle
    useEffect(() => {
        const handleKeyDown = (e: KeyboardEvent) => {
            if (e.ctrlKey && e.shiftKey && e.key === 'P') {
                e.preventDefault()
                setIsVisible(prev => !prev)
            }
        }

        window.addEventListener('keydown', handleKeyDown)
        return () => window.removeEventListener('keydown', handleKeyDown)
    }, [])

    if (!isVisible) {
        return (
            <button
                onClick={() => setIsVisible(true)}
                className="fixed bottom-4 right-4 z-50 p-2 bg-black/80 backdrop-blur-sm border border-white/10 rounded-lg text-white/60 hover:text-white transition-all"
                title="Показать метрики (Ctrl+Shift+P)"
            >
                <Activity className="w-4 h-4" />
            </button>
        )
    }

    return (
        <div className="fixed bottom-4 right-4 z-50 bg-black/90 backdrop-blur-md border border-white/10 rounded-xl p-4 text-white shadow-2xl min-w-[280px]">
            <div className="flex items-center justify-between mb-3">
                <div className="flex items-center gap-2">
                    <Activity className="w-4 h-4 text-blue-400" />
                    <h3 className="text-sm font-bold">Performance Monitor</h3>
                </div>
                <button
                    onClick={() => setIsVisible(false)}
                    className="text-white/40 hover:text-white text-xs"
                >
                    ✕
                </button>
            </div>

            <div className="space-y-2 text-xs">
                <div className="flex justify-between items-center">
                    <span className="text-white/60">FPS:</span>
                    <span className={`font-bold ${metrics.fps >= 55 ? 'text-green-400' :
                            metrics.fps >= 30 ? 'text-yellow-400' :
                                'text-red-400'
                        }`}>
                        {metrics.fps}
                    </span>
                </div>

                <div className="flex justify-between items-center">
                    <span className="text-white/60">Memory:</span>
                    <span className="font-mono text-blue-400">{metrics.memoryUsage}</span>
                </div>

                <div className="flex justify-between items-center">
                    <span className="text-white/60">Load Time:</span>
                    <span className="font-mono text-purple-400">{metrics.loadTime}ms</span>
                </div>

                <div className="flex justify-between items-center">
                    <span className="text-white/60">First Paint:</span>
                    <span className="font-mono text-orange-400">{metrics.renderTime}ms</span>
                </div>

                <div className="pt-2 border-t border-white/10 text-white/40 text-[10px]">
                    Ctrl+Shift+P для переключения
                </div>
            </div>
        </div>
    )
}
