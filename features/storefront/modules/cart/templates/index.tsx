import ItemsTemplate from "./items"
import Summary from "./summary"
import EmptyCartMessage from "../components/empty-cart-message"
import SignInPrompt from "../components/sign-in-prompt"
import Divider from "@/features/storefront/modules/common/components/divider"

interface CartTemplateProps {
  cart?: {
    id: string;
    lineItems: any[];
    region: any;
  };
  user: any;
}

const CartTemplate = ({ cart, user }: CartTemplateProps) => {
  return (
    <div className="py-4 sm:py-8">
      <div className="max-w-[1100px] w-full mx-auto px-3 sm:px-6" data-testid="cart-container">
        {cart?.lineItems?.length ? (
          <div className="grid grid-cols-1 lg:grid-cols-[1fr_340px] gap-4 items-start">
            <div className="flex flex-col rounded-lg bg-white p-4 shadow-sm sm:p-6 gap-y-4">
              {!user && (
                <>
                  <SignInPrompt />
                  <Divider />
                </>
              )}
              <ItemsTemplate items={cart.lineItems} region={cart.region} />
            </div>
            <div className="relative">
              <div className="flex flex-col gap-y-4 lg:sticky lg:top-24">
                {cart && cart.region && (
                  <>
                    <div className="rounded-lg bg-white p-4 shadow-sm sm:p-6">
                      <Summary cart={cart} />
                    </div>
                  </>
                )}
              </div>
            </div>
          </div>
        ) : (
          <div>
            <EmptyCartMessage />
          </div>
        )}
      </div>
    </div>
  )
}

export default CartTemplate

