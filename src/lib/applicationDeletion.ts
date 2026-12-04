export function canDeleteApplication(application: { processed: boolean }): boolean {
  return !application.processed;
}
