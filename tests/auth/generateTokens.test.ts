import assert from "node:assert/strict";
import { describe, it } from "node:test";
import "../setupEnv.js";
import {
  generateRefreshToken,
  verifyRefreshToken,
} from "../../src/services/auth/generateTokens.js";

describe("generateRefreshToken", () => {
  it("generates distinct tokens for the same user within one second", () => {
    const originalNow = Date.now;
    Date.now = () => 1_700_000_000_000;
    try {
      const first = generateRefreshToken({ userId: "user-1" });
      const second = generateRefreshToken({ userId: "user-1" });

      assert.notEqual(first, second);
      assert.equal(verifyRefreshToken(first).userId, "user-1");
      assert.equal(verifyRefreshToken(second).userId, "user-1");
    } finally {
      Date.now = originalNow;
    }
  });
});
