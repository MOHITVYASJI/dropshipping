"use client"

import LocalizedClientLink from "@/features/storefront/modules/common/components/localized-client-link"
import { useActionState } from "react"
// import Input from "@/features/storefront/modules/common/components/input" 
import { LOGIN_VIEW } from "@/features/storefront/modules/account/templates/login-template" 
import ErrorMessage from "@/features/storefront/modules/checkout/components/error-message" 
import { SubmitButton } from "@/features/storefront/modules/checkout/components/submit-button" 
import { signUp } from "@/features/storefront/lib/data/user" 
import { Input } from "@/components/ui/input"
import { keepTyped } from "../keep-typed"

type Props = {
  setCurrentView: (view: LOGIN_VIEW) => void
}

const Register = ({ setCurrentView }: Props) => {
  const [message, formAction] = useActionState(signUp, null) 

  return (
    <div
      className="max-w-sm flex flex-col items-center"
      data-testid="register-page"
    >
      <h1 className="mb-1 text-xl font-bold">Create your account</h1>
      <p className="text-center text-sm leading-6 font-normal text-foreground mb-4">
        Save your address and track your orders.
      </p>
      <form className="w-full flex flex-col" action={formAction} ref={keepTyped}>
        <div className="flex flex-col w-full gap-y-2">
          <Input
            className="h-12"
            // label="First name"
            name="first_name"
            placeholder="First Name"
            required
            autoComplete="given-name"
            data-testid="first-name-input"
          />
          <Input
            className="h-12"
            // label="Last name"
            name="last_name"
            placeholder="Last Name"
            required
            autoComplete="family-name"
            data-testid="last-name-input"
          />
          <Input
            className="h-12"
            // label="Email"
            name="email"
            placeholder="Email"
            required
            type="email"
            autoComplete="email"
            data-testid="email-input"
          />
          <Input
            className="h-12"
            // label="Phone"
            name="phone"
            placeholder="Phone Number"
            type="tel"
            autoComplete="tel"
            data-testid="phone-input"
          />
          <Input
            className="h-12"
            // label="Password"
            name="password"
            placeholder="Password"
            required
            type="password"
            autoComplete="new-password"
            data-testid="password-input"
          />
        </div>
        <ErrorMessage error={message} data-testid="register-error" />
        <span className="text-center text-foreground text-xs leading-5 font-normal mt-6">
          By creating an account, you agree to our{" "}
          <LocalizedClientLink href="/policies/privacy" className="underline">
            Privacy Policy
          </LocalizedClientLink>{" "}
          and{" "}
          <LocalizedClientLink href="/policies/terms" className="underline">
            Terms of Use
          </LocalizedClientLink>
          .
        </span>
        <SubmitButton className="h-12 w-full mt-6 rounded-lg border-0 bg-none bg-[#f26a0d] text-base font-bold text-white hover:bg-[#dd5e06]" data-testid="register-button">
          Join
        </SubmitButton>
      </form>
      <span className="text-center text-foreground text-xs leading-5 font-normal mt-6">
        Already a member?{" "}
        <button
          onClick={() => setCurrentView(LOGIN_VIEW.SIGN_IN)}
          className="underline"
        >
          Sign in
        </button>
        .
      </span>
    </div>
  )
}

export default Register
