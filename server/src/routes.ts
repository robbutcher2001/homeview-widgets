import express, { Router } from "express";
import { createWeatherProvider, type WeatherOptions } from "./weather.ts";

type PackageState = { detected: boolean; updatedAt: string | null };

const packageBody = (body: unknown): unknown => {
  if (body === null || typeof body !== "object" || Array.isArray(body) ||
      "detected" in body || !("text" in body) || typeof body.text !== "string") return body;
  try {
    // Protect JSON-encodes Custom Content in text. HomeKit sends detected directly.
    return JSON.parse(body.text);
  } catch (_) {
    return null;
  }
};

const createRoutes = (weatherOptions: WeatherOptions = {}) => {
  const router = Router({ caseSensitive: true, strict: true });
  router.use(express.json({ limit: "64kb" }));
  const getWeather = createWeatherProvider(weatherOptions);

  router.route("/drying")
    .all((request, response, next) => {
      if (request.method !== "GET") {
        response.set("Allow", "GET").status(405).json({ error: "Method not allowed" });
        return;
      }
      next();
    })
    .get(async (_request, response) => {
      const result = await getWeather();
      response.status(result.status).json(result.body);
    });

  let state: PackageState = { detected: false, updatedAt: null };

  router
    .route("/package")
    .all((request, response, next) => {
      if (request.method !== "GET" && request.method !== "POST") {
        response.set("Allow", "GET, POST").status(405).json({ error: "Method not allowed" });
        return;
      }

      next();
    })
    .get((_request, response) => {
      response.json(state);
    })
    .post((request, response) => {
      if (!request.is("application/json")) {
        response.status(415).json({ error: "Send a JSON body with Content-Type: application/json" });
        return;
      }

      const body = packageBody(request.body);

      if (
        body === null ||
        typeof body !== "object" ||
        Array.isArray(body) ||
        !("detected" in body) ||
        typeof body.detected !== "boolean"
      ) {
        response.status(400).json({ error: "detected must be a JSON boolean" });
        return;
      }

      state = { detected: body.detected, updatedAt: new Date().toISOString() };

      response.json(state);
    });

  return router;
};

export default createRoutes;
