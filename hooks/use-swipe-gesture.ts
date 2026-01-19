// Swipe gesture detection with direction lock
import { useRef, useState, useEffect, RefObject } from 'react'

interface SwipeState {
    startX: number
    startY: number
    currentX: number
    currentY: number
    direction: 'horizontal' | 'vertical' | null
    isLocked: boolean
}

export function useSwipeGesture(
    containerRef: RefObject<any>,
    onSwipeLeft?: () => void,
    onSwipeRight?: () => void,
    threshold: number = 100
) {
    const [swipeOffset, setSwipeOffset] = useState(0)
    const [isAnimating, setIsAnimating] = useState(false)

    const stateRef = useRef<SwipeState>({
        startX: 0,
        startY: 0,
        currentX: 0,
        currentY: 0,
        direction: null,
        isLocked: false
    })

    useEffect(() => {
        if (!containerRef.current) return

        const container = containerRef.current as HTMLElement

        const handleTouchStart = (e: TouchEvent) => {
            const touch = e.touches[0]
            stateRef.current = {
                startX: touch.clientX,
                startY: touch.clientY,
                currentX: touch.clientX,
                currentY: touch.clientY,
                direction: null,
                isLocked: false
            }
            setSwipeOffset(0)
        }

        const handleTouchMove = (e: TouchEvent) => {
            const touch = e.touches[0]
            const deltaX = touch.clientX - stateRef.current.startX
            const deltaY = touch.clientY - stateRef.current.startY

            // Direction lock: detect axis after 30px movement
            if (!stateRef.current.isLocked &&
                (Math.abs(deltaX) > 30 || Math.abs(deltaY) > 30)) {
                const isHorizontal = Math.abs(deltaX) > Math.abs(deltaY)
                stateRef.current.direction = isHorizontal ? 'horizontal' : 'vertical'
                stateRef.current.isLocked = true
            }

            // If horizontal swipe, prevent scroll and track offset
            if (stateRef.current.direction === 'horizontal') {
                e.preventDefault()
                stateRef.current.currentX = touch.clientX
                setSwipeOffset(deltaX)
            }
        }

        const handleTouchEnd = () => {
            const deltaX = stateRef.current.currentX - stateRef.current.startX

            if (stateRef.current.direction === 'horizontal') {
                if (deltaX > threshold && onSwipeRight) {
                    setIsAnimating(true)
                    onSwipeRight()
                    setTimeout(() => {
                        setIsAnimating(false)
                        setSwipeOffset(0)
                    }, 300)
                } else if (deltaX < -threshold && onSwipeLeft) {
                    setIsAnimating(true)
                    onSwipeLeft()
                    setTimeout(() => {
                        setIsAnimating(false)
                        setSwipeOffset(0)
                    }, 300)
                } else {
                    // Snap back
                    setSwipeOffset(0)
                }
            }

            // Reset state
            stateRef.current = {
                startX: 0,
                startY: 0,
                currentX: 0,
                currentY: 0,
                direction: null,
                isLocked: false
            }
        }

        container.addEventListener('touchstart', handleTouchStart, { passive: true })
        container.addEventListener('touchmove', handleTouchMove, { passive: false })
        container.addEventListener('touchend', handleTouchEnd)

        return () => {
            container.removeEventListener('touchstart', handleTouchStart)
            container.removeEventListener('touchmove', handleTouchMove)
            container.removeEventListener('touchend', handleTouchEnd)
        }
    }, [containerRef, onSwipeLeft, onSwipeRight, threshold])

    return {
        swipeOffset,
        isAnimating,
        isSwiping: stateRef.current.direction === 'horizontal'
    }
}
