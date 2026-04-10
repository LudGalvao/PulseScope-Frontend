import { proxyToBackend } from "@/lib/pulsescope-api";

interface RouteContext {
  params: Promise<{
    id: string;
  }>;
}

export async function PATCH(request: Request, context: RouteContext) {
  const { id } = await context.params;
  const body = await request.text();

  return proxyToBackend(`/api/alerts/${id}/status`, {
    method: "PATCH",
    body
  });
}
