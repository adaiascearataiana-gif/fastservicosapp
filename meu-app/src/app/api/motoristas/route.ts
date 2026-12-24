import { NextResponse } from "next/server";
import { fetchMotoristas } from "@/lib/fetchData";

export async function GET() {
  const { motoristas, demo } = await fetchMotoristas();
  return NextResponse.json({ motoristas, demo });
}
