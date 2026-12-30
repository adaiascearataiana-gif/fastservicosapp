import { NextResponse } from "next/server";
import { fetchDadosEmpresa } from "@/lib/fetchData";

export async function GET() {
  const { dados, demo } = await fetchDadosEmpresa();
  return NextResponse.json({ dados, demo });
}
