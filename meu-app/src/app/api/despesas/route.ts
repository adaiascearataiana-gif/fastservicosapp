import { NextResponse } from "next/server";
import { fetchDespesas } from "@/lib/fetchData";

export async function GET() {
  const { despesas, demo } = await fetchDespesas();
  return NextResponse.json({ despesas, demo });
}
