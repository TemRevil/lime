import { describe, expect, it } from "vitest";
import { signInMessage } from "./messages";

describe("signInMessage", () => {
  it("does not say which of the two was wrong", () => {
    expect(signInMessage({ code: "invalid_credentials", status: 400 })).toBe("Wrong email or password.");
  });

  it("says to confirm an address that was never confirmed", () => {
    expect(signInMessage({ code: "email_not_confirmed", status: 400 })).toMatch(/confirm/i);
  });

  it("asks for a pause when there were too many tries", () => {
    expect(signInMessage({ code: "over_request_rate_limit", status: 429 })).toMatch(/wait/i);
    expect(signInMessage({ status: 429 })).toMatch(/wait/i);
  });

  it("never blames the password when the server could not answer", () => {
    for (const error of [{}, { status: 0 }, { status: 503, code: "unexpected_failure" }]) {
      expect(signInMessage(error)).toMatch(/could not reach/i);
    }
  });
});
