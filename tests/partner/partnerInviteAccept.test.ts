import assert from "node:assert/strict";
import { afterEach, describe, it } from "node:test";
import "../setupEnv.js";
import { PartnerInvite } from "../../src/models/PartnerInvite.js";
import { respondToPartnerInvite } from "../../src/services/partner/partnerInviteService.js";

const originalFindOne = PartnerInvite.findOne;

afterEach(() => {
  PartnerInvite.findOne = originalFindOne;
});

describe("respondToPartnerInvite invalid links", () => {
  it("explains how to proceed when the token is unknown", async () => {
    PartnerInvite.findOne = async () => null;

    const result = await respondToPartnerInvite({
      rawToken: "invalid-token",
      decision: "accepted",
    });

    assert.deepEqual(result, {
      ok: false,
      status: 404,
      message: "This invitation link is invalid. Ask the person who invited you to send a new link.",
    });
  });

  it("returns an explicit expired response for an expired link", async () => {
    const expiredInvite = {
      expiresAt: new Date(Date.now() - 1_000),
      status: "sent",
    } as PartnerInvite;
    PartnerInvite.findOne = async () => expiredInvite;

    const result = await respondToPartnerInvite({
      rawToken: "expired-token",
      decision: "accepted",
    });

    assert.deepEqual(result, {
      ok: false,
      status: 410,
      message: "This invitation has expired. Ask the person who invited you to send a new invitation link.",
    });
  });
});
