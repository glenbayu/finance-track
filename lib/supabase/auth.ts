import { cache } from "react";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

/**
 * Deduplicates Supabase auth verification across Server Components
 * (e.g. DesktopSidebar + Page) within the same request lifecycle.
 */
export const getOptionalUser = cache(async () => {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  return { supabase, user };
});

export async function requireUser() {
  const { supabase, user } = await getOptionalUser();

  if (!user) {
    redirect("/login");
  }

  return { supabase, user };
}
