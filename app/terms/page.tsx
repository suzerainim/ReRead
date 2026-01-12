"use client"

import Link from "next/link"
import { BookOpen, ArrowLeft } from "lucide-react"

export default function TermsPage() {
    return (
        <div className="min-h-screen bg-background text-foreground p-6 md:p-12">
            <div className="max-w-3xl mx-auto space-y-8 animate-in fade-in duration-500">
                <header className="flex items-center justify-between border-b pb-6">
                    <Link href="/" className="flex items-center gap-2 hover:opacity-80 transition-opacity">
                        <div className="w-10 h-10 rounded-xl bg-primary/10 flex items-center justify-center">
                            <BookOpen className="w-5 h-5 text-primary" />
                        </div>
                        <span className="text-xl font-serif font-bold italic tracking-tight">ActiveReader</span>
                    </Link>
                    <Link href="/" className="text-sm font-medium flex items-center gap-2 text-muted-foreground hover:text-foreground">
                        <ArrowLeft className="w-4 h-4" /> Назад
                    </Link>
                </header>

                <main className="prose prose-sm md:prose-base dark:prose-invert max-w-none space-y-6">
                    <h1 className="text-3xl font-black uppercase tracking-tighter">Условия использования</h1>
                    <p className="text-muted-foreground italic">Последнее обновление: 12 января 2026 г.</p>

                    <section className="space-y-4">
                        <h2 className="text-xl font-bold">1. Принятие условий</h2>
                        <p>
                            Используя ActiveReader, вы соглашаетесь с данными условиями. Если вы не согласны, пожалуйста, прекратите использование сервиса.
                        </p>
                    </section>

                    <section className="space-y-4">
                        <h2 className="text-xl font-bold">2. Описание сервиса</h2>
                        <p>
                            ActiveReader — это платформа для активного чтения электронных книг с использованием искусственного интеллекта для генерации вопросов и проверки понимания текста.
                        </p>
                    </section>

                    <section className="space-y-4">
                        <h2 className="text-xl font-bold">3. Аккаунты пользователей</h2>
                        <p>
                            Вы несете ответственность за безопасность вашего аккаунта и пароля. Мы рекомендуем использовать сложные пароли и не передавать их третьим лицам.
                        </p>
                    </section>

                    <section className="space-y-4">
                        <h2 className="text-xl font-bold">4. Пожертвования и платежи</h2>
                        <p>
                            Все пожертвования через NOWPayments являются добровольными. Вы подтверждаете, что обладаете законным правом использовать выбранное средство платежа. Пожертвования не подлежат возврату, если иное не предусмотрено законодательством.
                        </p>
                    </section>

                    <section className="space-y-4">
                        <h2 className="text-xl font-bold">5. Ответственность</h2>
                        <p>
                            Сервис предоставляется "как есть". Мы стараемся обеспечить максимально стабильную работу, но не гарантируем отсутствие временных сбоев или ошибок в работе AI.
                        </p>
                    </section>

                    <section className="space-y-4">
                        <h2 className="text-xl font-bold">6. Изменения условий</h2>
                        <p>
                            Мы оставляем за собой право изменять эти условия в любое время. Продолжение использования сервиса после изменений означает ваше согласие с новой редакцией.
                        </p>
                    </section>
                </main>

                <footer className="border-t pt-8 text-center text-sm text-muted-foreground">
                    © 2026 ActiveReader. Все права защищены.
                </footer>
            </div>
        </div>
    )
}
