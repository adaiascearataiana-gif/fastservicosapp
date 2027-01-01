import { NextResponse } from "next/server";
import { getFastSession, unauthorized } from "@/lib/fast-session";
import { fetchDestinos } from "@/lib/fetchData";

export async function GET() {
  const session = await getFastSession();
  if (!session) return unauthorized();
  const { destinos, demo } = await fetchDestinos(session.token);
  return NextResponse.json({ destinos, demo });
}
