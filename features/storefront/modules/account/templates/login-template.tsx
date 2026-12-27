"use client"

import { useState } from "react"

import Register from "@/features/storefront/modules/account/components/register"
import Login from "@/features/storefront/modules/account/components/login"

export enum LOGIN_VIEW {
  SIGN_IN = "sign-in",
  REGISTER = "register",
}

const LoginTemplate = () => {
  const [currentView, setCurrentView] = useState("sign-in")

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
      {currentView === "sign-in" ? <Login setCurrentView={setCurrentView} /> : <Register setCurrentView={setCurrentView} />}
    </div>
  )
}

export default LoginTemplate
