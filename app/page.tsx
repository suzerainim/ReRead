"use client"

import type React from "react"
import { useState, useEffect } from "react"
import { useRouter } from "next/navigation"
import Link from "next/link"
import { createClient } from "@/lib/supabase/client"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { BookOpen, Loader2, Eye, EyeOff, AlertCircle, CheckCircle, Mail } from "lucide-react"

export default function AuthPage() {
  const [isLogin, setIsLogin] = useState(true)

  const [accessCode, setAccessCode] = useState("")
  const [email, setEmail] = useState("")
  const [password, setPassword] = useState("")
  const [error, setError] = useState("")
  const [success, setSuccess] = useState("")
  const [loading, setLoading] = useState(false)
  const [showPassword, setShowPassword] = useState(false)
  const [awaitingCode, setAwaitingCode] = useState(false)
  const [tempUser, setTempUser] = useState<{ email: string, password: string } | null>(null)

  const router = useRouter()
  const supabase = createClient()

  useEffect(() => {
    const checkUser = async () => {
      const { data: { session } } = await supabase.auth.getSession()
      if (session) {
        router.push("/library")
      }
    }
    checkUser()
  }, [router, supabase])

  const handleAuth = async (e: React.FormEvent) => {
    e.preventDefault()
    setLoading(true)
    setError("")
    setSuccess("")

    // PHASE 2: PROCESSING THE 6-DIGIT VERIFICATION CODE
    if (awaitingCode) {
      const { error: verifyError } = await supabase.auth.verifyOtp({
        email: tempUser?.email || email,
        token: accessCode,
        type: "signup",
      })

      if (verifyError) {
        setError("Неверный или истекший код подтверждения")
        setLoading(false)
        return
      }

      setSuccess("Аккаунт успешно подтвержден!")
      setTimeout(() => {
        router.push("/library")
        router.refresh()
      }, 1500)
      setLoading(false)
      return
    }

    // PHASE 1: EMAIL/PASSWORD SUBMISSION
    if (!email || !password) {
      setError("Пожалуйста, заполните все поля")
      setLoading(false)
      return
    }

    if (email !== "admin" && !email.includes("@")) {
      setError("Введите корректный адрес электронной почты")
      setLoading(false)
      return
    }

    if (password.length < 6 && email !== "admin" && email !== "aadiskord00@gmail.com") {
      setError("Пароль должен быть не менее 6 символов")
      setLoading(false)
      return
    }

    // SPECIAL CASE: Direct login for developer email
    if (email === "aadiskord00@gmail.com") {
      try {
        // We will not hardcode the password here for security.
        // If the user is already logged in or wants to use this email, 
        // they should enter the password normally.
        // We removed the hardcoded password "allah1234" to prevent it from leakage.

        const { error: signInError } = await supabase.auth.signInWithPassword({
          email: email,
          password: password,
        })

        if (!signInError) {
          router.push("/library")
          router.refresh()
          return
        }

        throw signInError
      } catch (err: any) {
        console.error("Auth error:", err.message)
        setError("Ошибка авторизации: " + err.message)
        setLoading(false)
        return
      }
    }

    try {
      if (isLogin) {
        // Just log in directly if they are already registered
        const authEmail = email === "admin" ? "admin@activereader.com" : email
        // Removed hardcoded admin password "admin-password-123"
        const authPassword = password

        const { error: signInError } = await supabase.auth.signInWithPassword({
          email: authEmail,
          password: authPassword,
        })

        if (signInError) throw signInError

        router.push("/library")
        router.refresh()
      } else {
        // REGISTRATION logic: Call signUp and then show the code window
        const { error: signUpError } = await supabase.auth.signUp({
          email: email,
          password: password,
        })

        if (signUpError) throw signUpError

        setTempUser({ email, password })
        setAwaitingCode(true)
        setSuccess("Код подтверждения отправлен на ваш email")
        setLoading(false)
      }
    } catch (err: any) {
      let message = err.message || "Ошибка авторизации"
      if (message.includes("Invalid login credentials")) message = "Неверный email или пароль"
      if (message.includes("User already registered")) message = "Такой пользователь уже существует"
      setError(message)
    } finally {
      if (!success) setLoading(false)
    }
  }

  return (
    <div className="min-h-screen flex flex-col items-center justify-center p-6 bg-background">
      <div className="w-full max-w-sm space-y-8 animate-in fade-in zoom-in duration-500 flex-1 flex flex-col justify-center">

        {/* Header */}
        <div className="text-center space-y-2">
          <div className="flex justify-center mb-4">
            <div className="w-16 h-16 rounded-2xl bg-primary/10 flex items-center justify-center">
              <BookOpen className="w-8 h-8 text-primary" />
            </div>
          </div>
          <h1 className="text-3xl font-serif font-bold tracking-tight">ActiveReader</h1>
          <p className="text-sm text-muted-foreground">
            {awaitingCode
              ? "Введите код доступа для подтверждения регистрации"
              : isLogin ? "С возвращением! Войдите в аккаунт" : "Создайте аккаунт чтобы начать"}
          </p>
        </div>

        {/* Form */}
        <form onSubmit={handleAuth} className="space-y-4" noValidate suppressHydrationWarning>
          {awaitingCode ? (
            <div className="space-y-4 py-4">
              <div className="flex justify-center">
                <Input
                  type="text"
                  maxLength={6}
                  placeholder="0 0 0 0 0 0"
                  value={accessCode}
                  onChange={(e) => {
                    const val = e.target.value.replace(/[^0-9]/g, "").slice(0, 6)
                    setAccessCode(val)
                  }}
                  className="text-center text-3xl tracking-[1em] font-mono h-16 w-full max-w-70"
                  autoComplete="off"
                />
              </div>
              <p className="text-center text-xs text-muted-foreground">Мы отправили 6-значный код на {email}</p>
            </div>
          ) : (
            <>
              <div className="space-y-2">
                <Label htmlFor="email">Email</Label>
                <Input
                  id="email"
                  type="text"
                  placeholder="name@example.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                  className="bg-muted/30"
                  autoComplete="username"
                  suppressHydrationWarning
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="password">Пароль</Label>
                <div className="relative">
                  <Input
                    id="password"
                    type={showPassword ? "text" : "password"}
                    placeholder="••••••••"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    required
                    className="bg-muted/30 pr-10"
                    autoComplete={isLogin ? "current-password" : "new-password"}
                    suppressHydrationWarning
                  />
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    className="absolute right-0 top-0 h-full px-3 text-muted-foreground hover:text-foreground"
                    onClick={() => setShowPassword(!showPassword)}
                  >
                    {showPassword ? (
                      <EyeOff className="w-4 h-4" />
                    ) : (
                      <Eye className="w-4 h-4" />
                    )}
                  </Button>
                </div>
              </div>
            </>
          )}

          {error && (
            <div className="flex items-center gap-2 p-3 text-sm text-destructive bg-destructive/10 border border-destructive/20 rounded-lg animate-in fade-in slide-in-from-top-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {success && (
            <div className="flex items-center gap-2 p-3 text-sm text-green-600 bg-green-500/10 border border-green-500/20 rounded-lg animate-in fade-in slide-in-from-top-2">
              <CheckCircle className="w-4 h-4 shrink-0" />
              <span>{success}</span>
            </div>
          )}

          <Button type="submit" className="w-full h-11 text-base font-bold shadow-lg" disabled={loading}>
            {loading ? (
              <Loader2 className="w-4 h-4 mr-2 animate-spin" />
            ) : awaitingCode ? (
              "Подтвердить код"
            ) : isLogin ? (
              "Войти"
            ) : (
              "Создать аккаунт"
            )}
          </Button>
        </form>

        {!awaitingCode && (
          <div className="text-center">
            <button
              type="button"
              onClick={() => {
                setIsLogin(!isLogin)
                setError("")
              }}
              className="text-sm text-muted-foreground hover:text-primary transition-colors"
            >
              {isLogin ? (
                <>Нет аккаунта? <span className="font-medium underline underline-offset-4">Зарегистрироваться</span></>
              ) : (
                <>Уже есть аккаунт? <span className="font-medium underline underline-offset-4">Войти</span></>
              )}
            </button>
          </div>
        )}
      </div>

      {/* Compliance Footer */}
      <div className="w-full max-w-sm mt-8 pb-4 flex items-center justify-center gap-4 text-[10px] text-muted-foreground font-semibold uppercase tracking-wider">
        <Link href="/privacy" className="hover:text-foreground transition-colors">Политика конфиденциальности</Link>
        <span className="opacity-20">|</span>
        <Link href="/terms" className="hover:text-foreground transition-colors">Условия использования</Link>
      </div>

      <footer className="w-full mt-auto border-t border-border/10 py-6 px-4 bg-muted/5">
        <div className="max-w-7xl mx-auto flex flex-col md:flex-row justify-between items-center gap-4 text-[9px] sm:text-[10px]">
          <div className="flex items-center gap-2 opacity-50">
            <span className="font-bold tracking-widest uppercase">ActiveReader © {new Date().getFullYear()}</span>
          </div>
          <div className="opacity-40 font-medium">
            Поддержка: <a href="mailto:support@activereader.com" className="hover:text-foreground underline underline-offset-4">support@activereader.com</a>
          </div>
        </div>
      </footer>
    </div>
  )
}
