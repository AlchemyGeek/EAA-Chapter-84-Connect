import { describe, it, expect } from "vitest";
import { linkifyText } from "./linkify";

describe("linkifyText", () => {
  it("turns a web address in the middle of text into a link", () => {
    expect(linkifyText("See https://eaa84.org/events for details")).toEqual([
      { type: "text", value: "See " },
      { type: "link", value: "https://eaa84.org/events", href: "https://eaa84.org/events" },
      { type: "text", value: " for details" },
    ]);
  });
  it("links www addresses and points them at https", () => {
    expect(linkifyText("www.eaa.org")).toEqual([
      { type: "link", value: "www.eaa.org", href: "https://www.eaa.org" },
    ]);
  });
  it("keeps sentence punctuation and wrapping brackets out of the link", () => {
    expect(linkifyText("(see https://eaa84.org).")).toEqual([
      { type: "text", value: "(see " },
      { type: "link", value: "https://eaa84.org", href: "https://eaa84.org" },
      { type: "text", value: ")." },
    ]);
  });
  it("keeps balanced brackets that belong to the address", () => {
    const url = "https://en.wikipedia.org/wiki/Van's_Aircraft_(company)";
    expect(linkifyText(`Read ${url}, please`)[1]).toEqual({ type: "link", value: url, href: url });
  });
  it("finds several addresses across lines", () => {
    const links = linkifyText("http://a.com\nand www.b.org/x?y=1&z=2!").filter((s) => s.type === "link");
    expect(links.map((l) => l.type === "link" && l.href)).toEqual(["http://a.com", "https://www.b.org/x?y=1&z=2"]);
  });
  it("leaves text without addresses, emails and other schemes untouched", () => {
    const text = "Email bob@example.com or javascript:alert(1) about the RV-7.";
    expect(linkifyText(text)).toEqual([{ type: "text", value: text }]);
  });
});
