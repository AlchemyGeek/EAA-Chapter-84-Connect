/**
 * Shared rule for the Import warning: local roster changes count as unsynced
 * when a changed member was edited after the chapter-wide "marked synced" time.
 */
export function hasUnsyncedRosterChanges(
  changedKeyIds: Iterable<number>,
  members: { key_id: number; updated_at: string }[],
  lastSyncedAt: string | null | undefined,
): boolean {
  const changed = new Set(changedKeyIds);
  if (changed.size === 0) return false;
  if (!lastSyncedAt) return true;
  const syncTime = new Date(lastSyncedAt).getTime();
  return members.some((m) => changed.has(m.key_id) && new Date(m.updated_at).getTime() > syncTime);
}
