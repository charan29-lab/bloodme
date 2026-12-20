// Serve the same function in Vite dev and preview as on Vercel.
export function install(server) {
  server.middlewares.use(async (req, res, next) => {
    if (req.url.split("?")[0] !== "/api/blood-banks") return next();
    try {
      const { default: handle } = await import("../api/blood-banks.js");
      await handle(req, res);
    } catch (error) {
      next(error);
    }
  });
}
