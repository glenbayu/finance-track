import { redirect } from "next/navigation";
import { cookies } from "next/headers";
import { LoaderCircle, LogOut } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { IDLE_COOKIE } from "@/lib/auth/idle-session";
import SubmitButton from "@/components/ui/submit-button";

type LogoutButtonProps = {
  className?: string;
  iconOnly?: boolean;
  labelClassName?: string;
};

async function logout() {
  "use server";

  const supabase = await createClient();
  await supabase.auth.signOut();
  const cookieStore = await cookies();
  cookieStore.delete(IDLE_COOKIE);
  redirect("/login");
}

export default function LogoutButton({
  className = "btn-secondary",
  iconOnly = false,
  labelClassName = "",
}: LogoutButtonProps) {
  return (
    <form action={logout} style={{ display: "contents" }}>
      <SubmitButton
        className={className}
        title="Keluar"
        aria-label="Keluar"
        pendingContent={
          iconOnly ? (
            <span className="inline-flex items-center justify-center">
              <LoaderCircle size={16} className="animate-spin" />
              <span className="sr-only">Keluar...</span>
            </span>
          ) : (
            <span className="inline-flex items-center justify-center gap-2">
              <LoaderCircle size={16} className="animate-spin" />
              <span className={labelClassName}>Keluar...</span>
            </span>
          )
        }
      >
        <span className="inline-flex items-center justify-center gap-2 font-medium text-[var(--lk-text-muted)] hover:text-[var(--lk-expense)] transition-colors">
          <LogOut size={16} className="flex-shrink-0" />
          {iconOnly ? <span className="sr-only">Keluar</span> : <span className={labelClassName}>Keluar</span>}
        </span>
      </SubmitButton>
    </form>
  );
}
