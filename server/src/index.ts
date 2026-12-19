import { createApp } from "./app.ts";

const value = process.env.APP_PORT ?? "9002";

const app = createApp();

const server = app.listen(Number(value), "0.0.0.0", (error?: Error) => {
  if (error) {
    console.error("HomeView server could not listen");
    process.exitCode = 1;
    return;
  }
  console.log(`HomeView package server listening on port ${value}`);
});

server.requestTimeout = 10_000;
server.headersTimeout = 5_000;

for (const signal of ["SIGTERM", "SIGINT"] as const) {
  process.on(signal, () => server.close(() => process.exit(0)));
}
