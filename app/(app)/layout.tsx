import { Suspense } from "react";
import type { ReactNode } from "react";
import DesktopSidebar from "@/components/layout/desktop-sidebar";
import CommandPalette from "@/components/layout/command-palette";
import QuickAddSheet from "@/components/transactions/quick-add-sheet";
import RouteProgress from "@/components/ui/route-progress";
import { TransactionListMemory } from "@/components/transactions/transaction-list-context";
import { createClient } from "@/lib/supabase/server";
import { getCurrentDate } from "@/lib/utils/date";
import { isMissingRelationError } from "@/lib/supabase/missing-relation";

async function getRecurringDueCount(): Promise<number> {
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return 0;

    const { count, error } = await supabase
      .from("recurring_transactions")
      .select("id", { count: "exact", head: true })
      .eq("user_id", user.id)
      .eq("is_active", true)
      .lte("next_due_date", getCurrentDate());

    if (error) {
      if (isMissingRelationError(error)) return 0;
      return 0;
    }

    return count ?? 0;
  } catch {
    return 0;
  }
}

export default async function ProtectedAppLayout({ children }: { children: ReactNode }) {
  const recurringDueCount = await getRecurringDueCount();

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
          {children}
        </div>
      </main>
    </div>
  );
}
