import { Suspense } from "react";
import type { ReactNode } from "react";
import DesktopSidebar from "@/components/layout/desktop-sidebar";
import CommandPalette from "@/components/layout/command-palette";
import QuickAddSheet from "@/components/transactions/quick-add-sheet";
import RouteProgress from "@/components/ui/route-progress";
import { TransactionListMemory } from "@/components/transactions/transaction-list-context";
import DemoBanner from "@/components/layout/demo-banner";
import { isDemoUserEmail } from "@/lib/auth/demo";
import { getOptionalUser } from "@/lib/supabase/auth";
import { getCurrentDate } from "@/lib/utils/date";
import { isMissingRelationError } from "@/lib/supabase/missing-relation";

async function getShellSessionInfo(): Promise<{ recurringDueCount: number; isDemo: boolean }> {
  try {
    const { supabase, user } = await getOptionalUser();
    if (!user) return { recurringDueCount: 0, isDemo: false };

    const isDemo = isDemoUserEmail(user.email);
    const { count, error } = await supabase
      .from("recurring_transactions")
      .select("id", { count: "exact", head: true })
      .eq("user_id", user.id)
      .eq("is_active", true)
      .lte("next_due_date", getCurrentDate());

    if (error) {
      if (isMissingRelationError(error)) return { recurringDueCount: 0, isDemo };
      return { recurringDueCount: 0, isDemo };
    }

    return { recurringDueCount: count ?? 0, isDemo };
  } catch {
    return { recurringDueCount: 0, isDemo: false };
  }
}

export default async function ProtectedAppLayout({ children }: { children: ReactNode }) {
  const { recurringDueCount, isDemo } = await getShellSessionInfo();

  return (
    <div style={{ display: "flex", minHeight: "100dvh", backgroundColor: "var(--lk-bg)" }}>
      <Suspense fallback={null}>
        <RouteProgress />
        <TransactionListMemory />
        <CommandPalette />
        <QuickAddSheet />
      </Suspense>
      <DesktopSidebar recurringDueCount={recurringDueCount} />
      <main
        className="app-shell-page w-full min-w-0"
        style={{
          paddingLeft: 0,
        }}
      >
        <div className="md:pl-16 lg:pl-[256px] min-h-full">
          {isDemo && <DemoBanner />}
          {children}
        </div>
      </main>
    </div>
  );
}
