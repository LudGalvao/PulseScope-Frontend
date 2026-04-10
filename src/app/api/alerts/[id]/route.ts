import { proxyToBackend } from "@/lib/pulsescope-api";

interface RouteContext {
  params: Promise<{
    id: string;
  }>;
}

export async function DELETE(_request: Request, context: RouteContext) {
  const { id } = await context.params;

  return proxyToBackend(`/api/alerts/${id}`, {
    method: "DELETE"
  });
}
