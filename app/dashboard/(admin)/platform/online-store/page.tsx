import { PageContainer } from "@/features/dashboard/components/PageContainer";
import { OnlineStoreEditor } from "@/features/platform/online-store/OnlineStoreEditor";

export default function Page() {
  return (
    <PageContainer title="Online store" breadcrumbs={[{ type: "page", label: "Online store" }]}>
      <OnlineStoreEditor />
    </PageContainer>
  );
}
