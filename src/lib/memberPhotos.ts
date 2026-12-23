export type MemberPhoto = { id: string; sort_order: number; is_hero?: boolean | null };

/** A member's photos in display order. */
export function orderPhotos<T extends MemberPhoto>(photos: T[]): T[] {
  return [...photos].sort((a, b) => a.sort_order - b.sort_order);
}

/** The hero picture: the one the member chose, otherwise their first photo. */
export function pickHeroPhoto<T extends MemberPhoto>(photos: T[]): T | null {
  const ordered = orderPhotos(photos);
  return ordered.find((photo) => photo.is_hero) ?? ordered[0] ?? null;
}

/** Every photo except the hero, in display order. */
export function otherPhotos<T extends MemberPhoto>(photos: T[]): T[] {
  const hero = pickHeroPhoto(photos);
  return orderPhotos(photos).filter((photo) => photo.id !== hero?.id);
}
