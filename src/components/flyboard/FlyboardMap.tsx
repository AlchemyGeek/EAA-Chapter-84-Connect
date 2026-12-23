import { useEffect, useRef, useState } from "react";
import { CircleMarker, MapContainer, Polyline, TileLayer, Tooltip, useMap, useMapEvents } from "react-leaflet";
import { DomEvent } from "leaflet";
import { Map, Scan, MessageCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Tooltip as ControlTooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { maplibreGL } from "@maplibre/maplibre-gl-leaflet";
import { setWorkerUrl } from "maplibre-gl";
import maplibreWorker from "maplibre-gl/dist/maplibre-gl-worker.mjs?worker&url";
import "leaflet/dist/leaflet.css";
import type { FlyboardAirport, FlyboardRoute } from "./types";

setWorkerUrl(maplibreWorker);

export function ColoredBasemap({ onFailure }: { onFailure: () => void }) {
  const map = useMap();
  useEffect(() => {
    let layer: ReturnType<typeof maplibreGL> | undefined;
    let renderer: ReturnType<ReturnType<typeof maplibreGL>["getMaplibreMap"]> | undefined;
    let canvas: HTMLCanvasElement | undefined;
    let active = true;
    const fail = () => { if (active) onFailure(); };
    try {
      layer = maplibreGL({ style: "https://tiles.openfreemap.org/styles/liberty" });
      layer.addTo(map);
      renderer = layer.getMaplibreMap();
      canvas = layer.getCanvas();
      renderer.on("error", fail);
      canvas.addEventListener("webglcontextlost", fail);
    } catch {
      fail();
    }
    return () => {
      active = false;
      if (layer) {
        renderer?.off("error", fail);
        canvas?.removeEventListener("webglcontextlost", fail);
        if (map.hasLayer(layer)) map.removeLayer(layer);
      }
    };
  }, [map, onFailure]);
  return null;
}

function MapResize() {
  const map = useMap();
  useEffect(() => {
    const container = map.getContainer();
    let frame = 0;
    const resize = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        if (container.clientWidth && container.clientHeight) map.invalidateSize({ pan: false });
      });
    };
    const observer = new ResizeObserver(resize);
    observer.observe(container);
    const visible = () => { if (!document.hidden) resize(); };
    document.addEventListener("visibilitychange", visible);
    window.addEventListener("pageshow", resize);
    resize();
    return () => {
      observer.disconnect();
      cancelAnimationFrame(frame);
      document.removeEventListener("visibilitychange", visible);
      window.removeEventListener("pageshow", resize);
    };
  }, [map]);
  return null;
}

function MapFocus({ airport }: { airport: FlyboardAirport | null }) {
  const map = useMap();
  useEffect(() => {
    if (airport) {
      const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      map.setView([airport.latitude, airport.longitude], 10, { animate: !reduceMotion });
    }
  }, [airport, map]);
  return null;
}

function ZoomLabels({ onChange }: { onChange: (show: boolean) => void }) {
  const map = useMapEvents({
    zoomend: () => onChange(map.getZoom() >= 9),
  });
  useEffect(() => onChange(map.getZoom() >= 9), [map, onChange]);
  return null;
}

function ViewControls({ routes, airports, visitsOnly }: { routes: FlyboardRoute[]; airports: FlyboardAirport[]; visitsOnly: boolean }) {
  const map = useMap();
  const controls = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!controls.current) return;
    DomEvent.disableClickPropagation(controls.current);
    DomEvent.disableScrollPropagation(controls.current);
  }, []);
  const positions = (visitsOnly ? airports.map((airport) => [airport.latitude, airport.longitude] as [number, number]) : routes.flatMap((route) => [
    ...route.positions,
    ...(route.from ? [[route.from.latitude, route.from.longitude] as [number, number]] : []),
    ...(route.to ? [[route.to.latitude, route.to.longitude] as [number, number]] : []),
  ])).filter(([lat, lng]) => Number.isFinite(lat) && Number.isFinite(lng) && Math.abs(lat) <= 90 && Math.abs(lng) <= 180);
  const fitLabel = visitsOnly ? "Fit all visited airports" : "Fit all shown flights";
  const fit = (points: [number, number][]) => {
    if (!points.length) return;
    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    map.fitBounds(points, { padding: [32, 56], maxZoom: 10, animate: !reduceMotion });
  };
  return <div ref={controls} role="group" aria-label="Map view controls" className="absolute right-3 top-3 z-[500] flex gap-2">
    <TooltipProvider>
      <ControlTooltip>
        <TooltipTrigger asChild><Button type="button" variant="outline" size="icon" aria-label={fitLabel} disabled={!positions.length} onClick={() => fit(positions)} className="h-11 w-11 bg-background shadow-none"><Scan className="h-5 w-5" /></Button></TooltipTrigger>
        <TooltipContent side="bottom" className="z-[600] text-base shadow-none">{fitLabel}</TooltipContent>
      </ControlTooltip>
      <ControlTooltip>
        <TooltipTrigger asChild><Button type="button" variant="outline" size="icon" aria-label="Focus on Washington state" onClick={() => fit([[45.54, -124.85], [49.05, -116.91]])} className="h-11 w-11 bg-background shadow-none"><Map className="h-5 w-5" /></Button></TooltipTrigger>
        <TooltipContent side="bottom" className="z-[600] text-base shadow-none">Washington state</TooltipContent>
      </ControlTooltip>
    </TooltipProvider>
  </div>;
}

type Props = {
  airports: FlyboardAirport[];
  routes?: FlyboardRoute[];
  selectedAirport?: FlyboardAirport | null;
  onAirportSelect: (airport: FlyboardAirport) => void;
  visitsOnly?: boolean;
};

export function visitorDotRadius(count: number) {
  return Math.min(24, 9 * Math.sqrt(Math.max(1, count)));
}

export function FlyboardMap({ airports, routes = [], selectedAirport = null, onAirportSelect, visitsOnly = false }: Props) {
  const [simpleMap, setSimpleMap] = useState(false);
  // A stable callback keeps ordinary marker/data updates from recreating the renderer.
  const useSimpleMap = useRef(() => setSimpleMap(true)).current;
  const [showLabels, setShowLabels] = useState(false);
  const [hoveredAirport, setHoveredAirport] = useState<string | null>(null);
  const visited = new Set(routes.flatMap((route) => [route.from?.ident, route.to?.ident].filter(Boolean)));

  return (
    <div className="space-y-2">
    <div className="relative isolate z-0 h-[430px] overflow-hidden rounded-lg border-[0.5px] border-border bg-muted sm:h-[520px]">
      <MapContainer
        center={[47.9083, -122.2815]}
        zoom={8}
        minZoom={2}
        zoomAnimation={false}
        attributionControl={false}
        className="h-full w-full"
      >
        {simpleMap ? <TileLayer url="https://tile.openstreetmap.org/{z}/{x}/{y}.png" maxZoom={19} /> : <ColoredBasemap onFailure={useSimpleMap} />}
        <MapResize />
        <MapFocus airport={selectedAirport} />
        <ZoomLabels onChange={setShowLabels} />
        <ViewControls routes={routes} airports={airports} visitsOnly={visitsOnly} />
        {airports.map((airport) => {
          const isVisited = visited.has(airport.ident);
          return (
            <CircleMarker
              key={airport.ident}
              className={visitsOnly ? "flyboard-visitor-dot" : undefined}
              center={[airport.latitude, airport.longitude]}
              radius={visitsOnly ? visitorDotRadius(airport.member_count ?? 1) : isVisited ? 5 : 4}
              pathOptions={{
                color: visitsOnly ? "hsl(var(--background))" : isVisited ? "hsl(var(--accent))" : "hsl(var(--muted-foreground))",
                fillColor: visitsOnly ? "hsl(var(--primary))" : isVisited ? "hsl(var(--accent))" : "hsl(var(--primary))",
                fillOpacity: visitsOnly || isVisited ? 1 : 0.75,
                weight: visitsOnly ? 3 : 1.5,
              }}
              eventHandlers={{ click: () => onAirportSelect(airport), mouseover: () => setHoveredAirport(airport.ident), mouseout: () => setHoveredAirport(null) }}
            >
              <Tooltip permanent={showLabels || airport.ident === "S43"} direction="top" offset={[0, -4]} className="flyboard-field-label">
                <div>{airport.ident}</div>
                {visitsOnly && <div>{airport.member_count} {airport.member_count === 1 ? "member has" : "members have"} been here · All time</div>}
                {(hoveredAirport === airport.ident || (!showLabels && airport.ident !== "S43")) && <div>Tap to find members who’ve been here</div>}
              </Tooltip>
            </CircleMarker>
          );
        })}
        {!visitsOnly && routes.filter((route) => route.positions.length >= 2).map((route) => (
          <Polyline
            key={route.id}
            className={route.example ? "flyboard-route flyboard-route--example" : "flyboard-route"}
            positions={route.positions}
            pathOptions={{
              color: route.example ? "hsl(var(--muted-foreground))" : route.own ? "hsl(var(--accent))" : "hsl(var(--secondary))",
              weight: Math.min(8, 2 + Math.log2(route.count + 1)),
              opacity: route.example ? 0.6 : 0.85,
            }}
          >
            <Tooltip className="flyboard-field-label">
              <div>{route.from?.ident ?? "Unknown field"} → {route.to?.ident ?? "Unknown field"}</div>
              <div>{new Date(`${route.date}T12:00:00`).toLocaleDateString()}</div>
              <div>{route.example ? "Example flight" : route.recorded ? "Recorded path" : "Airport-to-airport estimate"}</div>
            </Tooltip>
          </Polyline>
        ))}
      </MapContainer>
      <div className="pointer-events-none absolute bottom-2 left-2 z-[500] rounded bg-primary/90 px-2 py-1 text-[11px] leading-tight text-primary-foreground">
        <span className="pointer-events-auto">© <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer" className="underline">OpenStreetMap</a> contributors · <a href="https://openfreemap.org" target="_blank" rel="noreferrer" className="underline">OpenFreeMap</a></span>
      </div>
    </div>
      {visitsOnly && <div aria-label="Airport visitor legend" className="flex flex-wrap items-center gap-x-5 gap-y-2 text-base text-muted-foreground">
        <span>Members who have visited · All time</span>
        {[1, 3, 7].map((count) => <span key={count} className="flex min-h-11 items-center gap-2"><span aria-hidden="true" className="shrink-0 rounded-full border-[3px] border-background bg-primary" style={{ width: visitorDotRadius(count) * 2, height: visitorDotRadius(count) * 2 }} />{count} {count === 1 ? "member" : "members"}</span>)}
      </div>}
      {simpleMap && <div role="status" className="flex flex-wrap items-center gap-2 text-base text-muted-foreground">
        <span>Using a simpler map while the detailed map is unavailable.</span>
        <Button type="button" variant="outline" className="min-h-11 shadow-none" onClick={() => setSimpleMap(false)}>Retry detailed map</Button>
      </div>}
      <p className="flex items-start gap-2 text-base leading-snug text-muted-foreground">
        <MessageCircle aria-hidden="true" className="mt-0.5 h-4 w-4 shrink-0" />
        <span>Tap an airport dot to find members who’ve been there.</span>
      </p>
    </div>
  );
}
