import { describe, expect, it } from "vitest";
import { otherPhotos, pickHeroPhoto } from "./memberPhotos";

const photo = (id: string, sort_order: number, is_hero = false) => ({ id, sort_order, is_hero });

describe("hero picture", () => {
  it("is the photo the member chose", () => {
    expect(pickHeroPhoto([photo("a", 0), photo("b", 1, true), photo("c", 2)])?.id).toBe("b");
  });

  it("falls back to the first photo when none is chosen", () => {
    expect(pickHeroPhoto([photo("c", 2), photo("a", 0), photo("b", 1)])?.id).toBe("a");
  });

  it("is absent when the member has no photos", () => {
    expect(pickHeroPhoto([])).toBeNull();
  });

  it("is absent when the member explicitly removes it", () => {
    expect(pickHeroPhoto([photo("a", 0), photo("b", 1, true)], true)).toBeNull();
  });

  it("is left out of the other photos", () => {
    expect(otherPhotos([photo("a", 0), photo("b", 1, true), photo("c", 2)]).map((p) => p.id)).toEqual(["a", "c"]);
    expect(otherPhotos([photo("a", 0), photo("b", 1)]).map((p) => p.id)).toEqual(["b"]);
  });

  it("shows every photo in the gallery when the hero is removed", () => {
    expect(otherPhotos([photo("a", 0), photo("b", 1, true)], true).map((p) => p.id)).toEqual(["a", "b"]);
  });
});
