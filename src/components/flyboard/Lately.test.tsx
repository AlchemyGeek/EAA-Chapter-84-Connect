import { cleanup, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Lately } from "./Lately";
const rpc = vi.hoisted(() => vi.fn());
vi.mock("@/integrations/supabase/client", () => ({ supabase: { rpc } }));
const mount = (days = 30, myFlightsOnly = false, includeExamples = false) => render(<QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}><Lately days={days} myFlightsOnly={myFlightsOnly} includeExamples={includeExamples} /></QueryClientProvider>);
beforeEach(() => { rpc.mockReset(); rpc.mockResolvedValue({ error: null, data: { flights: 3, hours: 4.5, fields: 2, members: 2, moments: [], all_time: { flights: 123, hours: 200.5, fields: 42, members: 12 } } }); });
afterEach(cleanup);
it.each([7, 30, 60, 90])("requests the same %i day period used by the map and keeps lifetime totals separate", async (days) => {
  mount(days);
  expect(await screen.findByText("123 all time")).toBeVisible();
  expect(rpc).toHaveBeenCalledWith("flyboard_activity_summary", { _days: days, _include_examples: false, _my_flights_only: false });
  expect(screen.getByText("3", { exact: true })).toBeVisible();
});
it("requests personal period and all-time stats, hiding chapter participant counts", async () => {
  mount(7, true);
  await waitFor(() => expect(rpc).toHaveBeenCalledWith("flyboard_activity_summary", { _days: 7, _include_examples: false, _my_flights_only: true }));
  expect(await screen.findByText("123 all time")).toBeVisible();
  expect(screen.queryByText("Members who flew")).not.toBeInTheDocument();
});
it("passes examples only to selected-period stats", async () => {
  mount(60, false, true);
  expect(await screen.findByText("123 all time")).toBeVisible();
  expect(rpc).toHaveBeenCalledWith("flyboard_activity_summary", { _days: 60, _include_examples: true, _my_flights_only: false });
});
it("shows a failure instead of made-up totals", async () => {
  rpc.mockResolvedValue({ data: null, error: new Error("failed") });
  mount();
  expect(await screen.findByRole("alert")).toHaveTextContent("Recent flying could not be loaded");
  expect(screen.queryByText("123 all time")).not.toBeInTheDocument();
});
