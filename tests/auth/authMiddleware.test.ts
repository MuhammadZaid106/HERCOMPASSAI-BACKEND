import assert from "node:assert/strict";
import type { Response } from "express";
import { afterEach, describe, it } from "node:test";
import "../setupEnv.js";
import { RefreshToken } from "../../src/models/index.js";
import { requireAuth, type AuthenticatedRequest } from "../../src/middleware/authMiddleware.js";
import { generateAccessToken } from "../../src/services/auth/generateTokens.js";

const originalFindOne = RefreshToken.findOne;

afterEach(() => {
  RefreshToken.findOne = originalFindOne;
});

function requestWithSession(sessionId: string): AuthenticatedRequest {
  const token = generateAccessToken({
    userId: "user-1",
    email: "member@example.com",
    role: "member",
    plan: "free",
    sessionId,
  });
  return {
    headers: { authorization: `Bearer ${token}` },
  } as unknown as AuthenticatedRequest;
}

function responseCapture() {
  let statusCode = 200;
  let body: unknown;
  const response = {
    status(code: number) {
      statusCode = code;
      return this;
    },
    json(value: unknown) {
      body = value;
      return this;
    },
  } as unknown as Response;

  return {
    response,
    get statusCode() {
      return statusCode;
    },
    get body() {
      return body;
    },
  };
}

describe("requireAuth", () => {
  it("allows access only when the token family still has an active refresh token", async () => {
    const request = requestWithSession("family-1");
    const response = responseCapture();
    let advanced = false;
    RefreshToken.findOne = async () => ({} as RefreshToken);

    await requireAuth(request, response.response, () => {
      advanced = true;
    });

    assert.equal(advanced, true);
    assert.equal(request.user?.sessionId, "family-1");
    assert.equal(response.statusCode, 200);
  });

  it("rejects access tokens whose refresh-token family was revoked", async () => {
    const request = requestWithSession("revoked-family");
    const response = responseCapture();
    let advanced = false;
    RefreshToken.findOne = async () => null;

    await requireAuth(request, response.response, () => {
      advanced = true;
    });

    assert.equal(advanced, false);
    assert.equal(response.statusCode, 401);
    assert.deepEqual(response.body, {
      success: false,
      message: "This session is no longer active. Please log in again.",
    });
  });
});
