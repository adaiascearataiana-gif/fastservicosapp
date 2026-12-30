import { NextResponse } from "next/server";
import { fetchRelatorios } from "@/lib/fetchData";

export async function GET() {
  const dados = await fetchRelatorios();
  return NextResponse.json(dados);
}
