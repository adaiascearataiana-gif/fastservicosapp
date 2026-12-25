import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { revogarSessaoSupabase } from "@/lib/supabase";

export async function GET() {
  const jar = await cookies();
  const token = jar.get("fast_token")?.value;

  // A sessão remota é revogada com timeout; a sessão local é sempre removida.
  if (token) await revogarSessaoSupabase(token);
  jar.delete("fast_token");

  redirect("/login");
}
