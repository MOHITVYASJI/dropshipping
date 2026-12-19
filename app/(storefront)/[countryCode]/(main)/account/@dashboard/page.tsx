import { AccountDashboardPage } from "@/features/storefront/screens/AccountDashboardPage";
import { ReturnAfterLogin } from "@/features/storefront/screens/ReturnAfterLogin";

export default async function Page() {
  return (
    <>
      <ReturnAfterLogin />
      <AccountDashboardPage />
    </>
  );
}
