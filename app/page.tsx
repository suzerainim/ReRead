"use client"
import {
  BookOpen,
  Book,
  Library,
  Clock3,
  BarChart3,
  Bookmark,
  UserRound,
  Globe,
  Search,
  Upload,
  ChevronDown,
  Settings,
  Sparkles,
  Zap,
  Waves,
  Home,
  ArrowLeft,
  ArrowRight,
} from "lucide-react"

const libraryBooks = [
  {
    id: "bk-1",
    title: "Благоволитель",
    author: "Джонатан Литтелл",
    cover: "linear-gradient(140deg, #0f172a, #111827 45%, #7f1d1d 100%)",
  },
]

const quickActions = [
  { label: "Списки", icon: Book },
  { label: "Фокус", icon: Zap },
  { label: "AI", icon: Sparkles, active: true },
]

const navItems = [
  { label: "Недавно добавленные", icon: Clock3 },
  { label: "Недавно открытые", icon: BookOpen },
  { label: "Статистика", icon: BarChart3 },
  { label: "Все книги", icon: Library, active: true },
  { label: "Авторы", icon: UserRound },
  { label: "Сетевые каталоги", icon: Globe },
  { label: "Закладки", icon: Bookmark },
]

export default function HomePage() {
  return (
    <div className="min-h-screen bg-[#0b0f1a] text-foreground">
      <div className="flex min-h-screen">
        <aside className="hidden w-72 border-r border-border/70 bg-black/60 px-6 py-8 lg:flex lg:flex-col">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-primary/15">
              <BookOpen className="h-5 w-5 text-primary" />
            </div>
            <div>
              <p className="text-lg font-semibold">ActiveReader</p>
              <p className="text-xs text-muted-foreground">Твоя умная библиотека</p>
            </div>
          </div>

          <nav className="mt-8 space-y-2 text-sm">
            {navItems.slice(0, 4).map((item) => (
              <button
                key={item.label}
                className={`flex w-full items-center gap-3 rounded-xl px-4 py-3 text-left transition ${
                  item.active
                    ? "bg-primary/10 text-primary"
                    : "text-muted-foreground hover:bg-white/5 hover:text-foreground"
                }`}
              >
                <item.icon className="h-4 w-4" />
                {item.label}
              </button>
            ))}
          </nav>

          <p className="mt-8 text-[10px] font-semibold uppercase tracking-[0.2em] text-muted-foreground">
            Категории
          </p>
          <nav className="mt-3 space-y-2 text-sm">
            {navItems.slice(4).map((item) => (
              <button
                key={item.label}
                className="flex w-full items-center gap-3 rounded-xl px-4 py-3 text-left text-muted-foreground transition hover:bg-white/5 hover:text-foreground"
              >
                <item.icon className="h-4 w-4" />
                {item.label}
              </button>
            ))}
          </nav>

          <div className="mt-auto space-y-2 pt-8 text-xs text-muted-foreground">
            <button className="flex w-full items-center gap-2 rounded-xl border border-border/60 px-4 py-2">
              <Home className="h-4 w-4" />
              Домашний режим
            </button>
            <button className="flex w-full items-center gap-2 rounded-xl border border-border/60 px-4 py-2">
              <Settings className="h-4 w-4" />
              Настройки
            </button>
          </div>
        </aside>

        <div className="flex-1">
          <header className="flex items-center justify-between border-b border-border/70 bg-black/30 px-6 py-4">
            <div className="flex items-center gap-3 text-sm text-muted-foreground">
              <button className="flex items-center gap-2 rounded-lg border border-border/60 px-3 py-2">
                <ArrowLeft className="h-4 w-4" />
              </button>
              <button className="flex items-center gap-2 rounded-lg border border-border/60 px-3 py-2">
                <ArrowRight className="h-4 w-4" />
              </button>
              <button className="hidden items-center gap-2 rounded-lg border border-border/60 px-3 py-2 sm:flex">
                <Clock3 className="h-4 w-4" />
              </button>
            </div>
            <div className="flex flex-1 items-center justify-center">
              <div className="flex w-full max-w-lg items-center gap-3 rounded-full border border-border/70 bg-[#111827]/80 px-4 py-2 text-sm text-muted-foreground">
                <Search className="h-4 w-4" />
                Поиск...
              </div>
            </div>
            <button className="flex items-center gap-2 rounded-full bg-primary px-4 py-2 text-xs font-semibold text-white">
              <Upload className="h-4 w-4" />
              Добавить
            </button>
          </header>

          <main className="px-8 py-8">
            <div className="flex flex-wrap items-center justify-between gap-4 text-sm text-muted-foreground">
              <div className="flex items-center gap-3">
                <span className="flex items-center gap-2">
                  <Waves className="h-4 w-4 text-primary" />
                  Сортировать
                </span>
                <ChevronDown className="h-4 w-4" />
                <span className="ml-4 flex items-center gap-2">
                  <Library className="h-4 w-4 text-primary" />
                  Просмотреть
                </span>
                <ChevronDown className="h-4 w-4" />
              </div>
              <button className="flex items-center gap-2 rounded-full border border-border/60 px-3 py-1 text-xs">
                <Settings className="h-4 w-4" />
                Сведения
              </button>
            </div>

            <div className="mt-10">
              <p className="text-xs uppercase tracking-[0.3em] text-primary">Моя полка</p>
              <h1 className="mt-3 text-4xl font-semibold">Библиотека</h1>
              <p className="mt-2 text-sm text-muted-foreground">
                {libraryBooks.length} книга доступна.
              </p>
            </div>

            <div className="mt-10 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {libraryBooks.map((book) => (
                <div key={book.id} className="w-full max-w-[220px]">
                  <div
                    className="aspect-[3/4] rounded-2xl border border-border/70 shadow-[0_20px_40px_rgba(0,0,0,0.4)]"
                    style={{ background: book.cover }}
                  />
                  <p className="mt-4 text-sm font-semibold">{book.title}</p>
                  <p className="text-xs text-muted-foreground">{book.author}</p>
                </div>
              ))}
            </div>
          </main>
        </div>
      </div>
    </div>
  )
}
