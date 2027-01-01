import { NextResponse } from "next/server";
import { getFastSession, unauthorized } from "@/lib/fast-session";
import { fetchDashboard } from "@/lib/fetchData";

export async function GET() {
  const session = await getFastSession();
  if (!session) return unauthorized();
  const dados = await fetchDashboard(session.token);
  return NextResponse.json(dados);
}
