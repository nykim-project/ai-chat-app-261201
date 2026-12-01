import { supabaseBrowser } from "@/lib/supabase/browser";

let pending: Promise<string> | null = null;

async function signIn() {
  const supabase = supabaseBrowser();
  const existing = await supabase.auth.getSession();
  const current = existing.data.session?.user.id;
  if (current) return current;

  const signed = await supabase.auth.signInAnonymously();
  if (signed.error || !signed.data.user) {
    console.error("[supabase]", signed.error?.code ?? "anonymous");
    if (/anonymous/i.test(signed.error?.message ?? "")) {
      throw new Error("익명 로그인이 꺼져 있습니다. Supabase에서 Anonymous Sign-Ins를 켜 주세요.");
    }
    throw new Error("저장소에 로그인하지 못했습니다.");
  }
  return signed.data.user.id;
}

export function ensureUser() {
  pending ??= signIn().catch((error: unknown) => {
    pending = null;
    throw error;
  });
  return pending;
}
