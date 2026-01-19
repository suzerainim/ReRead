import type React from "react"
import type { Metadata, Viewport } from "next"
import { Merriweather, Inter } from "next/font/google"
import { Analytics } from "@vercel/analytics/next"
import "./globals.css"
import { OfflineIndicator } from "@/components/offline-indicator"
import { PerformanceMonitor } from "@/components/performance-monitor"

const merriweather = Merriweather({
  weight: ["300", "400", "700"],
  subsets: ["latin", "cyrillic"],
  variable: "--font-serif",
})
const inter = Inter({
  subsets: ["latin", "cyrillic"],
  variable: "--font-sans",
})

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#ffffff" },
    { media: "(prefers-color-scheme: dark)", color: "#000000" },
  ],
  width: "device-width",
  initialScale: 1,
  maximumScale: 5,
  userScalable: true,
}

export const metadata: Metadata = {
  title: "ReRead — Твоя умная библиотека с ИИ",
  description: "Читайте книги, сохраняйте заметки и проверяйте понимание прочитанного с помощью искусственного интеллекта. Поддержка FB2, EPUB, PDF и TXT.",
  generator: "v0.app",
  applicationName: "ReRead",
  authors: [{ name: "ReRead Team" }],
  keywords: ["читалка", "библиотека", "AI", "книги", "FB2", "EPUB", "PDF", "образование"],
  openGraph: {
    type: "website",
    locale: "ru_RU",
    url: "https://reread.app",
    title: "ReRead — Умная читалка будущего",
    description: "Профессиональный инструмент для глубокого чтения и анализа текстов.",
    siteName: "ReRead",
  },
  twitter: {
    card: "summary_large_image",
    title: "ReRead — Умная читалка",
    description: "Читайте эффективнее с AI-проверками понимания",
  },
  appleWebApp: {
    capable: true,
    statusBarStyle: "default",
    title: "ReRead",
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
      <body className={`${inter.variable} ${merriweather.variable} font-sans antialiased flex flex-col min-h-screen`} suppressHydrationWarning>
        <div className="flex-1 flex flex-col">
          {children}
          <OfflineIndicator />
          <PerformanceMonitor />
        </div>
        <Analytics />
      </body>
    </html>
  )
}
