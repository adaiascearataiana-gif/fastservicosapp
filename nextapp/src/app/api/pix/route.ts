import { NextResponse } from "next/server";
import { fetchPix } from "@/lib/fetchData";

export async function GET() {
  const { pix, demo } = await fetchPix();
  return NextResponse.json({ pix, demo });
}
