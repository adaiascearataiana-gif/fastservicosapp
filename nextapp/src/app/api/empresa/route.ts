import { NextResponse } from "next/server";
import { getFastSession, unauthorized } from "@/lib/fast-session";
import { fetchDadosEmpresa } from "@/lib/fetchData";

export async function GET() {
  const session = await getFastSession();
  if (!session) return unauthorized();
  const { dados, demo } = await fetchDadosEmpresa(session.token);
  return NextResponse.json({ dados, demo });
}
