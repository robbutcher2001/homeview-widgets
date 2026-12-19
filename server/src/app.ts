import express, { type ErrorRequestHandler } from "express";
import createRoutes from "./routes.ts";
import { createWebhookDiagnostics } from "./webhook-debug.ts";

type AppOptions = { webhookDebug?: boolean; log?: (entry: string) => void };

export const createApp = ({ webhookDebug = process.env.WEBHOOK_DEBUG === "1", log = console.log }: AppOptions = {}) => {
  const app = express();

  app.disable("x-powered-by");
  app.disable("etag");
  if (webhookDebug) app.use(createWebhookDiagnostics(log));
  app.use((_request, response, next) => {
    response.set("Cache-Control", "no-store");
    next();
  });
  app.use(createRoutes());
  app.use((_request, response) => {
    response.status(404).json({ error: "Not found" });
  });

  const errors: ErrorRequestHandler = (error: unknown, _request, response, next) => {
    if (response.headersSent) {
      next(error);
      return;
    }

    // Body-parser errors can contain the submitted body: return generic messages only.
    const type = error && typeof error === "object" && "type" in error ? error.type : undefined;
    if (type === "entity.too.large") {
      response.status(413).json({ error: "Body exceeds 64 KiB" });
    } else if (type === "entity.parse.failed" || type === "request.aborted" || type === "request.size.invalid") {
      response.status(400).json({ error: "Invalid JSON or incomplete request body" });
    } else if (type === "charset.unsupported" || type === "encoding.unsupported") {
      response.status(415).json({ error: "Unsupported body encoding" });
    } else {
      console.error("Package request failed");
      response.status(500).json({ error: "Internal server error" });
    }
  };

  app.use(errors);

  return app;
};
