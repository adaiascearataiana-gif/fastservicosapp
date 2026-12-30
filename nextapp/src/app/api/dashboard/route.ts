import { NextResponse } from "next/server";
import { fetchDashboard } from "@/lib/fetchData";

export async function GET() {
  const dados = await fetchDashboard();
  return NextResponse.json(dados);
}
