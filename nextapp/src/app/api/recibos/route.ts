import { NextResponse } from "next/server";
import { fetchRecibos } from "@/lib/fetchData";

export async function GET() {
  const { recibos, demo } = await fetchRecibos();
  return NextResponse.json({ recibos, demo });
}
