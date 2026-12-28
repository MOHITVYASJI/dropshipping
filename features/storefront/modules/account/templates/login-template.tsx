"use client"

import { useEffect, useState } from "react"
import { googleEnabled } from "@/features/storefront/lib/data/phone"

import Register from "@/features/storefront/modules/account/components/register"
import Login from "@/features/storefront/modules/account/components/login"

export enum LOGIN_VIEW {
  SIGN_IN = "sign-in",
  REGISTER = "register",
}

const LoginTemplate = () => {
  const [currentView, setCurrentView] = useState("sign-in")
  const [google, setGoogle] = useState(false)
  const [notice, setNotice] = useState("")
  useEffect(() => {
    googleEnabled().then(setGoogle).catch(() => {})
    const why = new URLSearchParams(window.location.search).get("google")
    if (why) setNotice(why === "password" ? "This email already has a password account. Sign in with your password."
      : why === "staff" ? "Staff accounts sign in with a password." : "Google sign-in didn't finish. Please try again.")
  }, [])

  return (
    <div className="flex w-full flex-col items-center">
      <img src="/images/brand/icon-192.png" alt="" className="mb-4 size-16 rounded-2xl shadow" />
      <div className="mb-6 grid w-full max-w-sm grid-cols-2 rounded-full bg-neutral-100 p-1 text-sm font-semibold" role="tablist">
        {([[LOGIN_VIEW.SIGN_IN, "Sign in"], [LOGIN_VIEW.REGISTER, "Create account"]] as const).map(([view, label]) => (
          <button key={view} type="button" role="tab" aria-selected={currentView === view} onClick={() => setCurrentView(view)}
            className={`rounded-full py-2 ${currentView === view ? "bg-[#0b1f4d] text-white shadow" : "text-neutral-600"}`}>
            {label}
          </button>
        ))}
      </div>
      {notice && <p role="alert" className="mb-4 max-w-sm text-center text-sm text-destructive">{notice}</p>}
      {google && (
        <>
          {/* A full page load: it leaves for Google */}
          <a href="/api/auth/google" className="flex h-12 w-full max-w-sm items-center justify-center rounded-lg border bg-white text-sm font-semibold text-neutral-800 hover:bg-neutral-50">
            Continue with Google
          </a>
          <p className="my-4 text-xs text-muted-foreground">or use email</p>
        </>
      )}
      {currentView === "sign-in" ? <Login setCurrentView={setCurrentView} /> : <Register setCurrentView={setCurrentView} />}
    </div>
  )
}

export default LoginTemplate
