import "@std/dotenv/load";
import Hapi from "@hapi/hapi";
import Inert from "@hapi/inert";
import { smsRoutes } from "./routes/sms.ts";
import { authMiddleware } from "./middleware/auth.ts";
import { dirname, fromFileUrl, join } from "@std/path";

const init = async () => {
  const server = Hapi.server({
    port: parseInt(Deno.env.get("PORT") || "3000"),
    host: "0.0.0.0",
    routes: {
      cors: {
        origin: ["*"],
        headers: ["Accept", "Authorization", "Content-Type"],
        credentials: true,
      },
      payload: {
        maxBytes: 52428800, // 50MB
      },
    },
  });

  // Register Inert BEFORE defining routes
  await server.register(Inert);

  // Auth middleware for API routes
  server.ext("onPreHandler", authMiddleware);

  // Register API routes
  server.route(smsRoutes);

  // Serve static files from ../static
  const currentDir = dirname(fromFileUrl(import.meta.url));
  const staticPath = join(currentDir, "..", "..", "static");

  server.route({
    method: "GET",
    path: "/{param*}",
    handler: {
      directory: {
        path: staticPath,
        index: ["index.html"],
        defaultExtension: "html",
      },
    },
  });

  // Fallback to index.html for SPA routing
  server.ext("onPreResponse", (request, h) => {
    const response = request.response;
    if (
      "isBoom" in response &&
      response.isBoom &&
      response.output?.statusCode === 404 &&
      !request.path.startsWith("/api")
    ) {
      return h.file(join(staticPath, "index.html"));
    }
    return h.continue;
  });

  await server.start();
  console.log(`🚀 Server running on ${server.info.uri}`);
  console.log(`📁 Serving static files from: ${staticPath}`);
};

init().catch((err) => {
  console.error("Failed to start server:", err);
  Deno.exit(1);
});
