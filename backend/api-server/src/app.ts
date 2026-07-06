import express, { type Express } from "express";
import cors from "cors";
import pinoHttp from "pino-http";
import router from "./routes";
import { errorHandler, notFoundHandler } from "./lib/http";
import { logger } from "./lib/logger";
import { securityHeaders } from "./middlewares/security";
import { registerNotificationHandlers } from "./modules/notifications/notifications.service";

// Subscribe notifications to domain events (ApplicationCreated, WorkerHired).
registerNotificationHandlers();

const app: Express = express();

// Behind a proxy/load balancer (Replit, Nginx) so req.ip reflects the client,
// not the proxy — required for correct per-IP rate limiting.
app.set("trust proxy", true);

app.use(
  pinoHttp({
    logger,
    serializers: {
      req(req) {
        return {
          id: req.id,
          method: req.method,
          url: req.url?.split("?")[0],
        };
      },
      res(res) {
        return {
          statusCode: res.statusCode,
        };
      },
    },
  }),
);
app.use(securityHeaders);
app.use(cors());
app.use(express.json({ limit: "1mb" }));
app.use(express.urlencoded({ extended: true, limit: "1mb" }));

app.use("/api", router);

// Unmatched route → 404 JSON, then the terminal error handler. Both must be
// registered after all routes.
app.use(notFoundHandler);
app.use(errorHandler);

export default app;
