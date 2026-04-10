import { proxyToBackend } from "@/lib/pulsescope-api";

export async function GET() {
  return proxyToBackend("/api/searches");
}

export async function POST(request: Request) {
  const body = await request.text();

  return proxyToBackend("/api/searches", {
    method: "POST",
    body
  });
}
