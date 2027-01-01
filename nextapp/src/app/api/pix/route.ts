import { NextResponse } from "next/server";
import { getFastSession, unauthorized } from "@/lib/fast-session";
import { fetchPix } from "@/lib/fetchData";

export async function GET() {
  const session = await getFastSession();
  if (!session) return unauthorized();
  const { pix, demo } = await fetchPix(session.token);
  return NextResponse.json({ pix, demo });
}
