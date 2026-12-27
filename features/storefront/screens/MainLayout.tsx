import BottomNav from "@/features/storefront/modules/layout/templates/bottom-nav"
import Footer from "@/features/storefront/modules/layout/templates/footer"
import ShopHeader from "@/features/storefront/modules/layout/templates/shop-header"
import OpenfrontCTA from "@/features/storefront/modules/layout/components/openfront-cta"
import FloatingOutsideCart from "@/features/storefront/modules/layout/components/openfront-cta/floating"
import { Metadata } from "next"
import InteractiveLink from "@/features/storefront/modules/common/components/interactive-link"
import StorefrontServer from "./StorefrontServer"
import StoreTheme from "@/features/storefront/modules/layout/components/store-theme"
import WhatsAppButton from "@/features/storefront/modules/layout/components/whatsapp-button"

export async function MainLayout({ children }: { children: React.ReactNode }) {
  const hideBranding = process.env.HIDE_OPENFRONT_BRANDING === 'true'

  return (
    <StorefrontServer
      prefetchUser={true}
      prefetchCart={true}
      prefetchCollections={true}
      prefetchCategories={true}
    >
      <StoreTheme />
      <ShopHeader />
      <div className="min-h-[70vh] bg-[#f1f3f6]" style={{ "--store-primary": "var(--ks-header, #0b1f4d)", "--color-primary": "var(--ks-header, #0b1f4d)", "--color-primary-foreground": "#fff", "--color-ring": "#f26a0d" } as React.CSSProperties}>{children}</div>
      <Footer />
      <BottomNav />
      <FloatingOutsideCart>
        <WhatsAppButton />
      </FloatingOutsideCart>
      {!hideBranding && (
        <FloatingOutsideCart>
          <OpenfrontCTA />
        </FloatingOutsideCart>
      )}
    </StorefrontServer>
  )
}

export const MainNotFoundMetadata: Metadata = {
  title: "404",
  description: "Something went wrong",
}

export function MainNotFound() {
  return (
    <div className="flex flex-col gap-4 items-center justify-center min-h-[calc(100vh-64px)]">
      <h1 className="text-2xl font-semibold text-foreground">Page not found</h1>
      <p className="text-xs font-normal text-foreground">
        The page you tried to access does not exist.
      </p>
      <InteractiveLink href="/">Go to frontpage</InteractiveLink>
    </div>
  )
}
