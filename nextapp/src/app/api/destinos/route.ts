import { NextResponse } from "next/server";
import { fetchDestinos } from "@/lib/fetchData";

export async function GET() {
  const { destinos, demo } = await fetchDestinos();
  return NextResponse.json({ destinos, demo });
}
