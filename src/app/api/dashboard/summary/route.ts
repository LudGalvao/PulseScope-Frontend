import { proxyToBackend } from "@/lib/pulsescope-api";

export async function GET() {
  return proxyToBackend("/api/dashboard/summary");
}
