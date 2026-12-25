import { NextResponse } from "next/server";
import { fetchRastreamento } from "@/lib/fetchData";

export async function GET() {
  const { pontos, demo } = await fetchRastreamento();
  return NextResponse.json({ pontos, demo });
}
