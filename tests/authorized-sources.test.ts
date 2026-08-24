import { describe, expect, it } from "vitest";
import { toPlainText, validateAuthorizedSourceInput } from "@/lib/jobs/authorized-sources";

describe("authorized public source validation", () => {
  it("accepts a bounded Greenhouse source configuration", () => {
    expect(validateAuthorizedSourceInput({
      source: "GREENHOUSE",
      boardToken: "company-board_1",
      company: "Example HK Ltd",
      location: "Hong Kong",
    })).toEqual({
      source: "GREENHOUSE",
      boardToken: "company-board_1",
      company: "Example HK Ltd",
      location: "Hong Kong",
    });
  });

  it("rejects URL-like or unsafe board tokens", () => {
    expect(() => validateAuthorizedSourceInput({
      source: "LEVER",
      boardToken: "https://jobs.lever.co/example",
      company: "Example",
    })).toThrow("Board token or site name");
  });
});

describe("source description normalization", () => {
  it("removes markup and preserves readable job text", () => {
    expect(toPlainText("<h2>Requirements</h2><p>Build <strong>data</strong> products &amp; workflows.</p>")).toBe("Requirements Build data products & workflows.");
  });
});
