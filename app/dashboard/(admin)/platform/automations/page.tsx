import { PageContainer } from "@/features/dashboard/components/PageContainer";
import { AutomationsPage } from "@/features/platform/automations/AutomationsPage";

export default function Page() {
  return (
    <PageContainer title="Automations" breadcrumbs={[{ type: "page", label: "Automations" }]}>
      <AutomationsPage />
    </PageContainer>
  );
}
