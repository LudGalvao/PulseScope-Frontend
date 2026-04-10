import { proxyToBackend } from "@/lib/pulsescope-api";

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const symbol = searchParams.get("symbol")?.trim() ?? "";

  return proxyToBackend(`/api/market/quote?symbol=${encodeURIComponent(symbol)}`);
}
