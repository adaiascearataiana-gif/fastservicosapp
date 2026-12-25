import { NextResponse } from "next/server";
import { fetchClientes } from "@/lib/fetchData";

export async function GET() {
  const { clientes, demo } = await fetchClientes();
  return NextResponse.json({ clientes, demo });
}
