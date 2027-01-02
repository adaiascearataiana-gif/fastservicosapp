import { NextResponse } from "next/server";
import { getFastSession, unauthorized } from "@/lib/fast-session";
import { fetchRastreamento } from "@/lib/fetchData";

export async function GET() {
  const session = await getFastSession();
  if (!session) return unauthorized();
  const { pontos, demo } = await fetchRastreamento(session.token);
  return NextResponse.json({ pontos, demo });
}
