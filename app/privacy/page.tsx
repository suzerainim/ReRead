"use client"

import Link from "next/link"
import { BookOpen, ArrowLeft } from "lucide-react"

export default function PrivacyPage() {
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
                    <h1 className="text-3xl font-black uppercase tracking-tighter">Политика конфиденциальности</h1>
                    <p className="text-muted-foreground italic">Последнее обновление: 12 января 2026 г.</p>

                    <section className="space-y-4">
                        <h2 className="text-xl font-bold">1. Сбор информации</h2>
                        <p>
                            Мы собираем только минимально необходимую информацию для работы сервиса ActiveReader:
                        </p>
                        <ul className="list-disc pl-5 space-y-2">
                            <li>Ваш адрес электронной почты (для создания аккаунта и входа).</li>
                            <li>Информацию о ваших книгах (которые вы загружаете локально или сохраняете в облаке).</li>
                            <li>Прогресс чтения и ваши заметки.</li>
                        </ul>
                    </section>

                    <section className="space-y-4">
                        <h2 className="text-xl font-bold">2. Использование данных</h2>
                        <p>
                            Ваши данные используются исключительно для обеспечения функциональности приложения:
                        </p>
                        <ul className="list-disc pl-5 space-y-2">
                            <li>Синхронизация между вашими устройствами.</li>
                            <li>Генерация вопросов с помощью AI по прочитанному тексту.</li>
                            <li>Уведомления о статусе пожертвований и подписок.</li>
                        </ul>
                    </section>

                    <section className="space-y-4">
                        <h2 className="text-xl font-bold">3. Платежи и NOWPayments</h2>
                        <p>
                            Для приема пожертвований мы используем сервис <strong>NOWPayments</strong>. Мы не собираем и не храним данные ваших банковских карт или крипто-кошельков на наших серверах. Все транзакции проходят на стороне платежного провайдера.
                        </p>
                    </section>

                    <section className="space-y-4">
                        <h2 className="text-xl font-bold">4. Безопасность</h2>
                        <p>
                            Мы используем современные методы шифрования для защиты ваших данных. Все пароли хранятся в зашифрованном виде (через сервис Supabase).
                        </p>
                    </section>

                    <section className="space-y-4">
                        <h2 className="text-xl font-bold">5. Контакты</h2>
                        <p>
                            По любым вопросам пишите нам на: <a href="mailto:support@activereader.com" className="text-primary underline">support@activereader.com</a>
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
