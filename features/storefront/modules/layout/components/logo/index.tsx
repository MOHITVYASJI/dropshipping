import LocalizedClientLink from '@/features/storefront/modules/common/components/localized-client-link';
import { getStore } from '@/features/storefront/lib/data/store';

export default async function Logo() {
  const store = await getStore();

  return (
    <LocalizedClientLink href="/" className="inline-block rounded-lg bg-white px-2 py-1" data-testid="nav-store-link">
      <img src="/images/brand/logo.png" alt={store?.name || 'Bazzimar'} className="h-8 w-auto" />
    </LocalizedClientLink>
  );
}
