// Inertial scroll hook for smooth momentum scrolling
import { useRef, useEffect, useState, RefObject } from 'react'

interface VelocityTracker {
    lastY: number
    lastTime: number
    velocities: number[]
}

export function useInertialScroll(
    containerRef: RefObject<any>,
    enabled: boolean = true
) {
    const [velocity, setVelocity] = useState(0)
    const [isDragging, setIsDragging] = useState(false)

    const trackerRef = useRef<VelocityTracker>({
        lastY: 0,
        lastTime: 0,
        velocities: []
    })

    // Track velocity during scroll
    useEffect(() => {
        if (!enabled || !containerRef.current) return

        const container = containerRef.current as HTMLElement
        let startY = 0
        let currentY = 0

        const handleTouchStart = (e: TouchEvent) => {
            startY = e.touches[0].clientY
            currentY = startY
            setIsDragging(true)
            trackerRef.current = {
                lastY: startY,
                lastTime: Date.now(),
                velocities: []
            }
        }

        const handleTouchMove = (e: TouchEvent) => {
            currentY = e.touches[0].clientY
            const now = Date.now()
            const dt = now - trackerRef.current.lastTime

            if (dt > 0) {
                const dy = currentY - trackerRef.current.lastY
                const v = dy / dt * 1000 // px/second

                trackerRef.current.velocities.push(v)
                if (trackerRef.current.velocities.length > 3) {
                    trackerRef.current.velocities.shift()
                }

                trackerRef.current.lastY = currentY
                trackerRef.current.lastTime = now
            }
        }

        const handleTouchEnd = () => {
            setIsDragging(false)

            // Calculate average velocity
            const vels = trackerRef.current.velocities
            if (vels.length > 0) {
                const avgVelocity = vels.reduce((a, b) => a + b, 0) / vels.length
                setVelocity(avgVelocity)
            }
        }

        container.addEventListener('touchstart', handleTouchStart, { passive: true })
        container.addEventListener('touchmove', handleTouchMove, { passive: true })
        container.addEventListener('touchend', handleTouchEnd)

        return () => {
            container.removeEventListener('touchstart', handleTouchStart)
            container.removeEventListener('touchmove', handleTouchMove)
            container.removeEventListener('touchend', handleTouchEnd)
        }
    }, [enabled, containerRef])

    // Momentum animation (fling)
    useEffect(() => {
        if (!enabled || !containerRef.current) return
        if (isDragging || Math.abs(velocity) < 50) return

        const container = containerRef.current
        let currentVelocity = velocity
        const friction = 0.95 // Decay coefficient
        let rafId: number

        const animate = () => {
            currentVelocity *= friction

            // Apply scroll
            container.scrollBy(0, currentVelocity / 60) // 60fps

            if (Math.abs(currentVelocity) > 1) {
                rafId = requestAnimationFrame(animate)
            } else {
                setVelocity(0)
            }
        }

        rafId = requestAnimationFrame(animate)

        return () => {
            if (rafId) cancelAnimationFrame(rafId)
        }
    }, [velocity, isDragging, enabled, containerRef])

    return {
        isDragging,
        velocity,
        isFlinging: !isDragging && Math.abs(velocity) > 1
    }
}
