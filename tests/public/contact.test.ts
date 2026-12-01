import assert from "node:assert/strict";
import type { AddressInfo } from "node:net";
import { after, before, describe, it } from "node:test";
import "../setupEnv.js";
import app from "../../src/app.js";

let server: ReturnType<typeof app.listen>;
let origin: string;

before(async () => {
  server = app.listen(0);
  await new Promise<void>((resolve) => server.once("listening", resolve));
  const address = server.address() as AddressInfo;
  origin = `http://127.0.0.1:${address.port}`;
});

after(async () => {
  await new Promise<void>((resolve, reject) =>
    server.close((error) => (error ? reject(error) : resolve()))
  );
});

describe("POST /api/public/contact", () => {
  it("rejects empty submission with 400 and field errors", async () => {
    const response = await fetch(`${origin}/api/public/contact`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({}),
    });

    assert.equal(response.status, 400);
    const body = (await response.json()) as {
      success: boolean;
      message: string;
      errors?: Record<string, string[]>;
    };
    assert.equal(body.success, false);
    assert.ok(body.errors?.name?.length);
    assert.ok(body.errors?.email?.length);
    assert.ok(body.errors?.topic?.length);
    assert.ok(body.errors?.message?.length);
  });

  it("rejects invalid email and short message with 400", async () => {
    const response = await fetch(`${origin}/api/public/contact`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: "Jane",
        email: "not-an-email",
        topic: "Member Support & Account",
        message: "Hi",
      }),
    });

    assert.equal(response.status, 400);
    const body = (await response.json()) as {
      success: boolean;
      errors?: Record<string, string[]>;
    };
    assert.equal(body.success, false);
    assert.ok(body.errors?.email?.length);
    assert.ok(body.errors?.message?.length);
  });

  it("does not confirm a valid submission when email delivery is unconfigured", async () => {
    const response = await fetch(`${origin}/api/public/contact`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: "Jane Doe",
        email: "jane@example.com",
        topic: "Member Support & Account",
        message: "I would like help connecting my partner invite link.",
      }),
    });

    assert.equal(response.status, 503);
    const body = (await response.json()) as {
      success: boolean;
      message: string;
    };
    assert.equal(body.success, false);
    assert.match(body.message, /couldn't send your message/i);
  });
});
