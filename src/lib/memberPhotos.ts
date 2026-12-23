export type MemberPhoto = { id: string; sort_order: number; is_hero?: boolean | null };

/** A member's photos in display order. */
export function orderPhotos<T extends MemberPhoto>(photos: T[]): T[] {
  return [...photos].sort((a, b) => a.sort_order - b.sort_order);
}

/** The chosen or first photo, unless the member explicitly removed the hero. */
export function pickHeroPhoto<T extends MemberPhoto>(photos: T[], heroImageRemoved = false): T | null {
  if (heroImageRemoved) return null;
  const ordered = orderPhotos(photos);
  return ordered.find((photo) => photo.is_hero) ?? ordered[0] ?? null;
}

/** Every photo except the hero, in display order. */
export function otherPhotos<T extends MemberPhoto>(photos: T[], heroImageRemoved = false): T[] {
  const hero = pickHeroPhoto(photos, heroImageRemoved);
  return orderPhotos(photos).filter((photo) => photo.id !== hero?.id);
}
