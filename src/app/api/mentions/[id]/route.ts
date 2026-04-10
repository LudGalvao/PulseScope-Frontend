import { proxyToBackend } from "@/lib/pulsescope-api";

interface RouteContext {
  params: Promise<{
    id: string;
  }>;
}

export async function GET(_request: Request, context: RouteContext) {
  const { id } = await context.params;
  return proxyToBackend(`/api/mentions/${id}`);
}
