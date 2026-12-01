import type { Request, Response, NextFunction } from "express";
import { Op } from "sequelize";
import { RefreshToken } from "../models/index.js";
import { verifyAccessToken, type AccessTokenPayload } from "../services/auth/generateTokens.js";
import { sendError } from "../utils/apiResponse.js";
import { logger } from "../utils/logger.js";

const authLog = logger.module("AUTH-MIDDLEWARE");

export interface AuthenticatedRequest extends Request {
  user?: AccessTokenPayload;
}

/**
 * Middleware: verifies the Bearer JWT and checks its refresh-token family is live.
 */
export function requireAuth(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): void {
  const authHeader = req.headers["authorization"];
  if (!authHeader || !authHeader.startsWith("Bearer ")) {
    sendError(res, 401, "Authentication required. Please log in.");
    return;
  }

  const token = authHeader.substring(7);

  let payload: AccessTokenPayload;
  try {
    payload = verifyAccessToken(token);
  } catch {
    authLog.warn("Invalid or expired access token");
    sendError(res, 401, "Session expired. Please log in again.");
    return;
  }

  if (!payload.sessionId) {
    sendError(res, 401, "Session expired. Please log in again.");
    return;
  }

  void RefreshToken.findOne({
    attributes: ["id"],
    where: {
      userId: payload.userId,
      familyId: payload.sessionId,
      revoked: false,
      expiresAt: { [Op.gt]: new Date() },
    },
  })
    .then((activeSession) => {
      if (!activeSession) {
        sendError(res, 401, "This session is no longer active. Please log in again.");
        return;
      }

      req.user = payload;
      next();
    })
    .catch((error: unknown) => {
      authLog.error("Could not verify active session", error);
      next(error);
    });
}
