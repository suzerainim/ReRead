
import React, { useEffect, useState, useRef } from 'react';

export const PerformanceWidget = () => {
    const [fps, setFps] = useState(0);
    const [memory, setMemory] = useState<any>(null);
    const [domNodes, setDomNodes] = useState(0);

    // Refs for PFS calculation
    const frames = useRef(0);
    const prevTime = useRef(performance.now());
    const requestRef = useRef<number | null>(null);

    useEffect(() => {
        const tick = () => {
            const time = performance.now();
            frames.current++;

            if (time >= prevTime.current + 1000) {
                setFps(Math.round((frames.current * 1000) / (time - prevTime.current)));
                const nav = performance as unknown as { memory?: { usedJSHeapSize: number; jsHeapSizeLimit: number } };
                if (nav.memory) {
                    setMemory(nav.memory);
                }
                setDomNodes(document.getElementsByTagName('*').length);

                prevTime.current = time;
                frames.current = 0;
            }

            requestRef.current = requestAnimationFrame(tick);
        };

        requestRef.current = requestAnimationFrame(tick);

        return () => {
            if (requestRef.current) cancelAnimationFrame(requestRef.current);
        };
    }, []);

    if (!fps) return null;

    return (
        <div className="fixed top-20 right-4 z-9999 pointer-events-none">
            <div className="bg-black/50 backdrop-blur-md text-[10px] font-mono text-green-400 p-3 rounded-xl border border-white/10 space-y-1 shadow-2xl">
                <div className="flex justify-between gap-4">
                    <span className="opacity-60">FPS:</span>
                    <span className="font-bold">{fps}</span>
                </div>
                {memory && (
                    <>
                        <div className="flex justify-between gap-4">
                            <span className="opacity-60">RAM (Heap):</span>
                            <span className="font-bold">{(memory.usedJSHeapSize / 1048576).toFixed(1)} MB</span>
                        </div>
                        <div className="flex justify-between gap-4">
                            <span className="opacity-60">Limit:</span>
                            <span className="font-bold">{(memory.jsHeapSizeLimit / 1048576).toFixed(0)} MB</span>
                        </div>
                    </>
                )}
                <div className="flex justify-between gap-4">
                    <span className="opacity-60">DOM Nodes:</span>
                    <span className="font-bold">{domNodes}</span>
                </div>
            </div>
        </div>
    );
};
