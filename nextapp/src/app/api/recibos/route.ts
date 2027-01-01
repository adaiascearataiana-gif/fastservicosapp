import { NextResponse } from "next/server";
import { getFastSession, unauthorized } from "@/lib/fast-session";
import { fetchRecibos } from "@/lib/fetchData";

export async function GET() {
  const session = await getFastSession();
  if (!session) return unauthorized();
  const { recibos, demo } = await fetchRecibos(session.token);
  return NextResponse.json({ recibos, demo });
}
