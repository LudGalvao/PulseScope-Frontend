import { NextResponse } from "next/server";

const backendBaseUrl =
  process.env.PULSESCOPE_API_BASE_URL ?? "http://localhost:8080";

function buildBackendUrl(path: string) {
  return new URL(path, backendBaseUrl).toString();
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function resolveMessage(payload: unknown, fallback: string) {
  if (typeof payload === "string" && payload.trim().length > 0) {
    return payload;
  }

  if (isRecord(payload)) {
    const candidates = ["message", "error", "detail"];
    for (const key of candidates) {
      const value = payload[key];
      if (typeof value === "string" && value.trim().length > 0) {
        return value;
      }
    }
  }

  return fallback;
}

async function parseResponseBody(response: Response) {
  const text = await response.text();

  if (!text) {
    return null;
  }

  try {
    return JSON.parse(text) as unknown;
  } catch {
    return text;
  }
}

export async function proxyToBackend(path: string, init: RequestInit = {}) {
  const headers = new Headers(init.headers);

  headers.set("Accept", "application/json");

  if (init.body && !headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json");
  }

  try {
    const response = await fetch(buildBackendUrl(path), {
      ...init,
      headers,
      cache: "no-store"
    });

    const payload = await parseResponseBody(response);

    if (payload === null) {
      return new NextResponse(null, { status: response.status });
    }

    if (response.ok) {
      return NextResponse.json(payload, { status: response.status });
    }

    const message = resolveMessage(
      payload,
      `O backend PulseScope respondeu com status ${response.status}.`
    );

    if (isRecord(payload)) {
      return NextResponse.json({ ...payload, message }, { status: response.status });
    }

    return NextResponse.json({ message }, { status: response.status });
  } catch {
    return NextResponse.json(
      {
        message: `Nao foi possivel conectar ao backend PulseScope em ${backendBaseUrl}. Inicie a API Spring Boot ou ajuste PULSESCOPE_API_BASE_URL.`
      },
      { status: 503 }
    );
  }
}
