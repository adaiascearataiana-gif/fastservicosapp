import { NextResponse } from "next/server";
import { fetchRotas } from "@/lib/fetchData";

export async function GET() {
  const { rotas, demo } = await fetchRotas();
  return NextResponse.json({ rotas, demo });
}
