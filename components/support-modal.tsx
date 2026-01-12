"use client"

import { useState } from "react"
import { Button } from "@/components/ui/button"
import { X, Zap, Bitcoin, Wallet, Share2 } from "lucide-react"

interface SupportModalProps {
    isOpen: boolean
    onClose: () => void
    trialDaysLeft: number
}

export function SupportModal({ isOpen, onClose, trialDaysLeft }: SupportModalProps) {
    const [view, setView] = useState<"main" | "crypto">("main")
    const [loading, setLoading] = useState(false)
    const [selectedAmount, setSelectedAmount] = useState<number | null>(5)
    const [copiedCrypto, setCopiedCrypto] = useState(false)

    const cryptoAddress = "UQAb6dvN13pgXdlv3GrRSL0AaJsTXAK8-jiZeaIbkbgueKru"
    const donationLink = "https://donatello.to/active-reader"

    if (!isOpen) return null

    const handleCopyCrypto = () => {
        navigator.clipboard.writeText(cryptoAddress)
        setCopiedCrypto(true)
        setTimeout(() => setCopiedCrypto(false), 2000)
    }

    const handleDonationClick = () => {
        window.open(donationLink, "_blank")
    }

    const handleCryptoInvoice = async () => {
        if (!selectedAmount) return;
        setLoading(true);
        try {
            const response = await fetch("/api/support/nowpayments", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ amount: selectedAmount }),
            });
            const data = await response.json();
            if (data.invoice_url) {
                window.open(data.invoice_url, "_blank");
            }
        } catch (error) {
            console.error("Failed to create invoice:", error);
        } finally {
            setLoading(false);
        }
    }

    return (
        <div className="fixed inset-0 z-100 flex items-center justify-center p-4 bg-background/80 backdrop-blur-xl animate-in fade-in duration-300">
            <div className={`w-full ${view === "crypto" ? "max-w-[380px]" : "max-w-[340px]"} bg-card border border-border/50 rounded-4xl shadow-3xl overflow-hidden relative p-8 animate-in zoom-in-95 duration-500 transition-all`}>
                {/* Close/Back Button */}
                <button
                    onClick={view === "crypto" ? () => setView("main") : onClose}
                    className="absolute top-5 right-5 z-10 p-2.5 rounded-full hover:bg-muted transition-colors text-muted-foreground/50 hover:text-foreground"
                >
                    {view === "crypto" ? <Share2 className="w-5 h-5 opacity-40" /> : <X className="w-5 h-5" />}
                </button>

                {view === "main" ? (
                    <div className="flex flex-col gap-6 pt-2 animate-in fade-in duration-300">
                        <div className="text-center space-y-1.5">
                            <h3 className="text-base font-black uppercase tracking-[0.2em] text-foreground">Поддержать</h3>
                            <p className="text-xs text-muted-foreground">Выбери удобный способ оплаты</p>
                        </div>

                        {/* Primary Card Button */}
                        <button
                            onClick={handleDonationClick}
                            className="group relative w-full h-16 rounded-2xl bg-linear-to-r from-blue-600 to-blue-500 p-px shadow-xl shadow-blue-500/25 active:scale-[0.98] transition-all"
                        >
                            <div className="absolute inset-x-0 -top-px h-px bg-white/25 rounded-full" />
                            <div className="flex items-center justify-center gap-3.5 w-full h-full bg-linear-to-r from-blue-600 to-blue-500 rounded-[calc(1rem-1px)]">
                                <Zap className="w-5 h-5 fill-white animate-pulse" />
                                <span className="text-sm font-bold text-white uppercase tracking-wider">
                                    Карта / Apple Pay
                                </span>
                            </div>
                        </button>

                        {/* NOWPayments Crypto Button */}
                        <button
                            onClick={() => setView("crypto")}
                            className="group relative w-full h-16 rounded-2xl bg-linear-to-r from-orange-600 to-amber-500 p-px shadow-xl shadow-orange-500/25 active:scale-[0.98] transition-all"
                        >
                            <div className="absolute inset-x-0 -top-px h-px bg-white/25 rounded-full" />
                            <div className="flex items-center justify-center gap-3.5 w-full h-full bg-linear-to-r from-orange-600 to-amber-500 rounded-[calc(1rem-1px)]">
                                <Bitcoin className="w-5 h-5 fill-white" />
                                <span className="text-sm font-bold text-white uppercase tracking-wider">
                                    Криптовалюта
                                </span>
                            </div>
                        </button>

                        <div className="flex items-center gap-4 opacity-30 mt-2">
                            <div className="h-px flex-1 bg-foreground" />
                            <span className="text-[10px] font-bold uppercase tracking-[0.2em]">или прямой перевод</span>
                            <div className="h-px flex-1 bg-foreground" />
                        </div>

                        {/* TON Address Backup */}
                        <div className="p-4 rounded-3xl bg-foreground/[0.03] border border-foreground/10 space-y-2 text-center group cursor-pointer hover:bg-foreground/[0.05] transition-colors"
                            onClick={handleCopyCrypto}>
                            <div className="flex items-center justify-center gap-2">
                                <Wallet className="w-4 h-4 text-muted-foreground/70" />
                                <h3 className="text-[10px] font-black uppercase tracking-[0.3em] text-muted-foreground/80">TON Wallet</h3>
                            </div>
                            <p className="font-mono text-[11px] text-muted-foreground/50 break-all leading-relaxed px-4">
                                {cryptoAddress}
                            </p>
                            <div className="h-2 flex items-center justify-center mt-1">
                                {copiedCrypto ? (
                                    <span className="text-[9px] font-bold text-green-500 uppercase tracking-widest">Скопировано</span>
                                ) : (
                                    <span className="text-[9px] font-bold text-muted-foreground/20 uppercase tracking-widest opacity-0 group-hover:opacity-100 transition-opacity">Нажми, чтобы скопировать</span>
                                )}
                            </div>
                        </div>
                    </div>
                ) : (
                    <div className="flex flex-col gap-6 animate-in slide-in-from-right-8 fade-in duration-500">
                        <div className="text-center pt-2 space-y-1">
                            <h3 className="text-sm font-black uppercase tracking-[0.3em] text-orange-500">Крипто-донат</h3>
                            <p className="text-[10px] text-muted-foreground uppercase tracking-widest">Выбери сумму (USD)</p>
                        </div>

                        <div className="grid grid-cols-3 gap-2">
                            {[5, 10, 25, 50, 100, 250].map((amount) => (
                                <button
                                    key={amount}
                                    onClick={() => setSelectedAmount(amount)}
                                    className={`py-3 rounded-xl border text-xs font-bold transition-all ${selectedAmount === amount
                                            ? "bg-orange-500/10 border-orange-500 text-orange-500 shadow-sm"
                                            : "bg-muted/30 border-border hover:border-orange-500/50"
                                        }`}
                                >
                                    ${amount}
                                </button>
                            ))}
                        </div>

                        <button
                            onClick={handleCryptoInvoice}
                            disabled={loading}
                            className="group relative w-full h-14 rounded-2xl bg-orange-500 p-px shadow-lg shadow-orange-500/20 active:scale-[0.98] disabled:opacity-50 transition-all font-bold text-white uppercase text-xs tracking-widest"
                        >
                            {loading ? "Создаем счет..." : `Поддержать на $${selectedAmount}`}
                        </button>

                        <div className="flex flex-col gap-3 mt-2">
                            <p className="text-[9px] text-center text-muted-foreground leading-relaxed px-6">
                                Либо воспользуйтесь прямой страницей оплаты:
                            </p>
                            <Button
                                onClick={() => window.open(`https://nowpayments.io/donation/4e65a8c1-87ec-4a2d-b164-d6d7b145118f`, "_blank")}
                                className="w-full h-10 rounded-xl bg-orange-500/5 hover:bg-orange-500/10 text-orange-500 border-none shadow-none text-[9px] font-bold uppercase tracking-widest transition-all"
                            >
                                <Share2 className="w-3 h-3 mr-2" />
                                Страница оплаты
                            </Button>
                        </div>
                    </div>
                )}
            </div>
        </div>
    )
}
