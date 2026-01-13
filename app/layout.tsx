import type React from "react"
import type { Metadata, Viewport } from "next"
import { Merriweather, Inter } from "next/font/google"
import { Analytics } from "@vercel/analytics/next"
import "./globals.css"
import { OfflineIndicator } from "@/components/offline-indicator"

const merriweather = Merriweather({
  weight: ["300", "400", "700"],
  subsets: ["latin", "cyrillic"],
})
const inter = Inter({ subsets: ["latin", "cyrillic"] })

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#ffffff" },
    { media: "(prefers-color-scheme: dark)", color: "#000000" },
  ],
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
  userScalable: false,
}

export const metadata: Metadata = {
  title: "ActiveReader - Читалка с проверкой понимания",
  description: "Читайте книги эффективнее с AI-проверками понимания",
  generator: "v0.app",
  appleWebApp: {
    capable: true,
    statusBarStyle: "default",
    title: "ActiveReader",
  },
  icons: {
    icon: [
      {
        url: "/icon-light-32x32.png",
        media: "(prefers-color-scheme: light)",
      },
      {
        url: "/icon-dark-32x32.png",
        media: "(prefers-color-scheme: dark)",
      },
      {
        url: "/icon.svg",
        type: "image/svg+xml",
      },
    ],
    apple: "/apple-icon.png",
  },
}

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode
}>) {
  return (
    <html lang="ru" className="dark" suppressHydrationWarning>
      <body className="font-sans antialiased flex flex-col min-h-screen" suppressHydrationWarning>
        <div className="flex-1">
          {children}
          <OfflineIndicator />
        </div>
        <footer className="border-t py-2.5 px-4 bg-background/50 backdrop-blur-sm">
          <div className="max-w-7xl mx-auto flex flex-col md:flex-row justify-between items-center gap-4 text-[9px] sm:text-[10px]">
            <div className="flex items-center gap-2 opacity-50">
              <span className="font-bold tracking-widest uppercase">ActiveReader © {new Date().getFullYear()}</span>
            </div>

            <div className="flex items-center gap-6 font-semibold uppercase tracking-widest text-muted-foreground/40">
              <a href="/privacy" className="hover:text-foreground transition-colors">Политика конфиденциальности</a>
              <a href="/terms" className="hover:text-foreground transition-colors">Условия использования</a>
            </div>

            <div className="opacity-40 font-medium">
              Поддержка: <a href="mailto:support@activereader.com" className="hover:text-foreground underline underline-offset-4">support@activereader.com</a>
            </div>
          </div>
        </footer>
        <Analytics />
      </body>
    </html>
  )
}
