import { validateEitaaInitData } from "./auth.mjs";

const DEFAULT_ALLOWED_ORIGINS = ["https://dhghanati-cloud.github.io"];

function getAllowedOrigins() {
  const configured = Deno.env.get("HAMYARAK_ALLOWED_ORIGINS");
  return configured
    ? configured.split(",").map((value) => value.trim()).filter(Boolean)
    : DEFAULT_ALLOWED_ORIGINS;
}

function jsonResponse(body: unknown, status: number, origin: string) {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "no-store",
      "Access-Control-Allow-Origin": origin,
      "Vary": "Origin",
    },
  });
}

Deno.serve(async (request: Request) => {
  const origin = request.headers.get("Origin") ?? "";
  const allowedOrigins = getAllowedOrigins();
  if (!origin || !allowedOrigins.includes(origin)) {
    return new Response("Forbidden", { status: 403, headers: { "Cache-Control": "no-store" } });
  }

  const corsHeaders = {
    "Access-Control-Allow-Origin": origin,
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type",
    "Access-Control-Max-Age": "600",
    "Vary": "Origin",
  };

  if (request.method === "OPTIONS") {
    return new Response(null, { status: 204, headers: corsHeaders });
  }
  if (request.method !== "POST") {
    return new Response("Method not allowed", { status: 405, headers: corsHeaders });
  }
  if (!request.headers.get("Content-Type")?.toLowerCase().startsWith("application/json")) {
    return jsonResponse({ error: "content_type_must_be_json" }, 415, origin);
  }

  const contentLength = Number(request.headers.get("Content-Length") ?? "0");
  if (contentLength > 12288) {
    return jsonResponse({ error: "request_too_large" }, 413, origin);
  }

  const appToken = Deno.env.get("EITAA_APP_TOKEN");
  if (!appToken) {
    return jsonResponse({ error: "eitaa_auth_not_configured" }, 503, origin);
  }

  let body: unknown;
  try {
    const reader = request.body?.getReader();
    if (!reader) return jsonResponse({ error: "empty_request_body" }, 400, origin);
    const chunks: Uint8Array[] = [];
    let totalBytes = 0;
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      totalBytes += value.byteLength;
      if (totalBytes > 12288) {
        await reader.cancel();
        return jsonResponse({ error: "request_too_large" }, 413, origin);
      }
      chunks.push(value);
    }
    const bodyBytes = new Uint8Array(totalBytes);
    let offset = 0;
    for (const chunk of chunks) {
      bodyBytes.set(chunk, offset);
      offset += chunk.byteLength;
    }
    body = JSON.parse(new TextDecoder().decode(bodyBytes));
  } catch {
    return jsonResponse({ error: "invalid_json" }, 400, origin);
  }

  const initData = (body as { initData?: unknown } | null)?.initData;
  if (typeof initData !== "string") {
    return jsonResponse({ error: "initData_required" }, 400, origin);
  }

  try {
    const result = await validateEitaaInitData(initData, appToken);
    if (!result.valid) {
      return jsonResponse({ error: "eitaa_init_data_invalid", reason: result.reason }, 401, origin);
    }

    // Verification only: this endpoint does not create a Supabase session,
    // link accounts, or authorize access to user data.
    return jsonResponse({ verified: true, auth_date: result.authDate, user: result.user }, 200, origin);
  } catch (error) {
    console.error("Eitaa initData verification failed:", error instanceof Error ? error.message : "unknown");
    return jsonResponse({ error: "verification_unavailable" }, 500, origin);
  }
});
