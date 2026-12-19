import type { RequestHandler } from "express";

type BodyShape = string | { [key: string]: BodyShape };

const bodyShape = (value: unknown, depth = 0): BodyShape => {
  if (value === null) return "null";
  if (Array.isArray(value)) return "array";
  if (typeof value === "object") {
    if (depth >= 2) return "object";
    return Object.fromEntries(Object.entries(value).slice(0, 12).map(([key, entry]) =>
      [key.slice(0, 80), bodyShape(entry, depth + 1)]));
  }
  if (typeof value === "string" && value.length <= 4096 && /^[\s]*[\[{]/.test(value)) {
    try {
      // Custom Content may be JSON encoded inside a string. Report its shape,
      // never the original message, camera details or other scalar values.
      return { type: "string", json: bodyShape(JSON.parse(value), depth) };
    } catch (_) { /* Ordinary strings are reported only by type. */ }
  }
  return typeof value;
};

export const createWebhookDiagnostics = (log: (entry: string) => void): RequestHandler =>
  (request, response, next) => {
    if (request.method === "POST" && request.path === "/package") {
      const receivedAt = new Date().toISOString();
      // Register before the JSON parser so its 400/413 errors are included too.
      response.once("finish", () => {
        log(JSON.stringify({
          event: "package-webhook",
          receivedAt,
          method: request.method,
          contentType: request.get("content-type")?.slice(0, 160) ?? null,
          status: response.statusCode,
          body: bodyShape(request.body),
        }));
      });
    }
    next();
  };
