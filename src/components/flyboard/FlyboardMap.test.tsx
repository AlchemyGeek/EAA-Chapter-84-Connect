import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { FlyboardMap } from "./FlyboardMap";

const mocks = vi.hoisted(() => ({ fail: undefined as (() => void) | undefined, throwOnAdd: false,
  remove: vi.fn(), off: vi.fn(), add: vi.fn(), canvas: undefined as HTMLCanvasElement | undefined }));
vi.mock("maplibre-gl", () => ({ setWorkerUrl: vi.fn() }));
vi.mock("maplibre-gl/dist/maplibre-gl-worker.mjs?worker&url", () => ({ default: "worker.js" }));
vi.mock("@maplibre/maplibre-gl-leaflet", () => ({ maplibreGL: () => ({
  addTo: () => { mocks.add(); if (mocks.throwOnAdd) throw new Error("WebGL unavailable"); },
  getMaplibreMap: () => ({ on: (_: string, handler: () => void) => { mocks.fail = handler; }, off: mocks.off }),
  getCanvas: () => mocks.canvas,
}) }));
vi.mock("leaflet", () => ({ DomEvent: { disableClickPropagation: vi.fn(), disableScrollPropagation: vi.fn() } }));
vi.mock("react-leaflet", () => ({
  MapContainer: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
  TileLayer: () => <div data-testid="simple-map" />,
  CircleMarker: () => null, Polyline: () => null, Tooltip: () => null,
  useMap: () => map,
  useMapEvents: () => map,
}));
const map = { hasLayer: () => true, removeLayer: mocks.remove, getZoom: () => 8,
  getContainer: () => document.body, invalidateSize: vi.fn() };
beforeEach(() => {
  vi.clearAllMocks();
  mocks.throwOnAdd = false;
  mocks.canvas = document.createElement("canvas");
  vi.stubGlobal("ResizeObserver", class { observe() {} disconnect() {} });
});
afterEach(() => { cleanup(); vi.unstubAllGlobals(); });
const mount = () => render(<FlyboardMap airports={[]} onAirportSelect={() => {}} />);
it("recovers from a tile-renderer error and lets the member retry", () => {
  mount();
  fireEvent(mocks.canvas!, new Event("webglcontextlost"));
  expect(screen.getByTestId("simple-map")).toBeInTheDocument();
  expect(mocks.remove).toHaveBeenCalledTimes(1);
  fireEvent.click(screen.getByRole("button", { name: "Retry detailed map" }));
  expect(screen.queryByTestId("simple-map")).not.toBeInTheDocument();
  expect(mocks.add).toHaveBeenCalledTimes(2);
});
it("recovers when the detailed map cannot start", () => {
  mocks.throwOnAdd = true;
  mount();
  expect(screen.getByTestId("simple-map")).toBeInTheDocument();
  expect(screen.getByRole("status")).toHaveTextContent("Using a simpler map");
});
it("replaces a failed vector source without recreating the renderer on ordinary updates", () => {
  const view = mount();
  view.rerender(<FlyboardMap airports={[]} onAirportSelect={() => {}} />);
  expect(mocks.add).toHaveBeenCalledTimes(1);
  act(() => mocks.fail!());
  expect(mocks.off).toHaveBeenCalled();
  expect(screen.getByTestId("simple-map")).toBeInTheDocument();
});