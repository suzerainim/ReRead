"use client"

import { WifiOff } from "lucide-react"
import { useOnlineStatus } from "@/hooks/use-online-status"
import { cn } from "@/lib/utils"

export function OfflineIndicator() {
    const isOnline = useOnlineStatus()

    if (isOnline) return null

    return (
        <div className="fixed bottom-4 right-4 z-50 animate-in slide-in-from-bottom-5 fade-in duration-300">
            <div className={cn(
                "flex items-center gap-2 px-4 py-2 rounded-full shadow-lg",
                "bg-destructive text-destructive-foreground font-medium text-sm",
                "border border-destructive/20"
            )}>
                <WifiOff className="w-4 h-4" />
                <span>Офлайн режим</span>
            </div>
        </div>
    )
}
