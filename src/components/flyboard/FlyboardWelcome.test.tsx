import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { FlyboardWelcome } from "./FlyboardWelcome";

const store = vi.hoisted(() => ({ dismissed: false, fail: false }));
vi.mock("@/integrations/supabase/client", () => ({ supabase: { from: () => ({
  select: () => ({ eq: () => ({ maybeSingle: async () => ({ data: store.dismissed ? { user_id: "pilot" } : null, error: null }) }) }),
  upsert: async () => { if (store.fail) return { error: new Error("save failed") }; store.dismissed = true; return { error: null }; },
}) } }));
function mount() {
  return render(<QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } })}><FlyboardWelcome userId="pilot" onChoose={vi.fn()} /></QueryClientProvider>);
}
afterEach(cleanup);
beforeEach(() => { store.dismissed = false; store.fail = false; });
it("remembers a successful dismissal when the member returns", async () => {
  const view = mount();
  fireEvent.click(await screen.findByRole("button", { name: "Dismiss Flyboard welcome" }));
  await waitFor(() => expect(screen.queryByRole("button", { name: "Dismiss Flyboard welcome" })).not.toBeInTheDocument());
  expect(store.dismissed).toBe(true);
  view.unmount();
  mount();
  await waitFor(() => expect(screen.queryByRole("heading", { name: "Your chapter. Your next adventure." })).not.toBeInTheDocument());
});
it("keeps the banner available when saving the dismissal fails", async () => {
  store.fail = true;
  mount();
  fireEvent.click(await screen.findByRole("button", { name: "Dismiss Flyboard welcome" }));
  expect(await screen.findByRole("alert")).toHaveTextContent("Couldn’t save your dismissal");
  expect(screen.getByRole("heading", { name: "Your chapter. Your next adventure." })).toBeVisible();
  expect(store.dismissed).toBe(false);
});