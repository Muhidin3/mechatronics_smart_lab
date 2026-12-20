import express, {
  type RequestHandler,
  type ErrorRequestHandler,
} from "express";
import { rateLimit } from "express-rate-limit";
import { ZodError } from "zod";
import { ApiError, check } from "./common.ts";

export function limitRequests(limit: number) {
  return rateLimit({
    windowMs: 60000,
    limit,
    standardHeaders: "draft-8",
    legacyHeaders: false,
    // Ignore forwarded IPs. Only the direct peer is trusted for rate limiting.
    validate: { xForwardedForHeader: false, forwardedHeader: false },
    message: { code: "VALIDATION_ERROR", message: "Too many attempts" },
  });
}

export function jsonBody(limit: number): RequestHandler {
  const parse = express.json({ limit, inflate: false });
  return (req, res, next) => {
    if (
      req.headers["transfer-encoding"] ||
      Number(req.headers["content-length"]) > 0
    )
      check(req.is("application/json"), "VALIDATION_ERROR", 415);
    parse(req, res, next);
  };
}

export const errors: ErrorRequestHandler = (
  error: unknown,
  _req,
  res,
  next,
) => {
  if (res.headersSent) return next(error);
  if (error instanceof ApiError) {
    res.status(error.status).json({
      code: error.apiCode,
      message: error.message,
      details: error.details,
    });
    return;
  }
  const err = error as { status?: number; code?: string };
  const invalid =
    error instanceof ZodError ||
    ["23505", "22021", "22003", "22P05", "22008"].includes(err?.code ?? "");
  const status = invalid
    ? 400
    : err?.status && [400, 413, 415].includes(err.status)
      ? err.status
      : 500;
  if (status === 500)
    console.error(
      "Request failed",
      error instanceof Error ? error.name : "unknown",
    );
  res
    .status(status)
    .json(
      status === 500
        ? { code: "UNKNOWN", message: "Service error" }
        : { code: "VALIDATION_ERROR", message: "Invalid request" },
    );
};
