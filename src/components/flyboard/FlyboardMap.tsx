import { useEffect, useRef, useState } from "react";
import { CircleMarker, MapContainer, Polyline, Tooltip, useMap, useMapEvents } from "react-leaflet";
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

function ColoredBasemap() {
  const map = useMap();
  useEffect(() => {
    const layer = maplibreGL({ style: "https://tiles.openfreemap.org/styles/liberty" });
    layer.addTo(map);
    return () => {
      if (map.hasLayer(layer)) map.removeLayer(layer);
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

function ViewControls({ routes }: { routes: FlyboardRoute[] }) {
  const map = useMap();
  const controls = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!controls.current) return;
    DomEvent.disableClickPropagation(controls.current);
    DomEvent.disableScrollPropagation(controls.current);
  }, []);
  const positions = routes.flatMap((route) => [
    ...route.positions,
    ...(route.from ? [[route.from.latitude, route.from.longitude] as [number, number]] : []),
    ...(route.to ? [[route.to.latitude, route.to.longitude] as [number, number]] : []),
  ]).filter(([lat, lng]) => Number.isFinite(lat) && Number.isFinite(lng) && Math.abs(lat) <= 90 && Math.abs(lng) <= 180);
  const fit = (points: [number, number][]) => {
    if (!points.length) return;
    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    map.fitBounds(points, { padding: [32, 56], maxZoom: 10, animate: !reduceMotion });
  };
  return <div ref={controls} role="group" aria-label="Map view controls" className="absolute right-3 top-3 z-[500] flex gap-2">
    <TooltipProvider>
      <ControlTooltip>
        <TooltipTrigger asChild><Button type="button" variant="outline" size="icon" aria-label="Fit all shown flights" disabled={!positions.length} onClick={() => fit(positions)} className="h-11 w-11 bg-background shadow-none"><Scan className="h-5 w-5" /></Button></TooltipTrigger>
        <TooltipContent side="bottom" className="z-[600] text-base shadow-none">Fit all shown flights</TooltipContent>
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
};

export function FlyboardMap({ airports, routes = [], selectedAirport = null, onAirportSelect }: Props) {
  const [showLabels, setShowLabels] = useState(false);
  const [hoveredAirport, setHoveredAirport] = useState<string | null>(null);
  const visited = new Set(routes.flatMap((route) => [route.from?.ident, route.to?.ident].filter(Boolean)));

  return (
    <div className="relative isolate z-0 h-[430px] overflow-hidden rounded-lg border-[0.5px] border-border bg-muted sm:h-[520px]">
      <MapContainer
        center={[47.9083, -122.2815]}
        zoom={8}
        minZoom={2}
        zoomAnimation={false}
        attributionControl={false}
        className="h-full w-full"
      >
        <ColoredBasemap />
        <MapFocus airport={selectedAirport} />
        <ZoomLabels onChange={setShowLabels} />
        <ViewControls routes={routes} />
        {airports.map((airport) => {
          const isVisited = visited.has(airport.ident);
          return (
            <CircleMarker
              key={airport.ident}
              center={[airport.latitude, airport.longitude]}
              radius={isVisited ? 5 : 4}
              pathOptions={{
                color: isVisited ? "hsl(var(--accent))" : "hsl(var(--muted-foreground))",
                fillColor: isVisited ? "hsl(var(--accent))" : "hsl(var(--primary))",
                fillOpacity: isVisited ? 1 : 0.75,
                weight: 1.5,
              }}
              eventHandlers={{ click: () => onAirportSelect(airport), mouseover: () => setHoveredAirport(airport.ident), mouseout: () => setHoveredAirport(null) }}
            >
              <Tooltip permanent={showLabels || airport.ident === "S43"} direction="top" offset={[0, -4]} className="flyboard-field-label">
                <div>{airport.ident}</div>
                {(hoveredAirport === airport.ident || (!showLabels && airport.ident !== "S43")) && <div>Tap to find members who’ve been here</div>}
              </Tooltip>
            </CircleMarker>
          );
        })}
        {routes.filter((route) => route.positions.length >= 2).map((route) => (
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
      <div className="pointer-events-none absolute bottom-12 left-3 right-3 z-[500] flex w-fit max-w-[calc(100%-1.5rem)] items-center gap-2 rounded-lg border-[0.5px] border-border bg-background/95 px-3 py-2 text-base text-foreground">
        <MessageCircle aria-hidden="true" className="h-5 w-5 shrink-0 text-primary" />
        <span>Tap an airport dot to find members who’ve been there.</span>
      </div>
      <div className="pointer-events-none absolute bottom-2 left-2 z-[500] rounded bg-primary/90 px-2 py-1 text-[11px] leading-tight text-primary-foreground">
        <span className="pointer-events-auto">© <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer" className="underline">OpenStreetMap</a> contributors · <a href="https://openfreemap.org" target="_blank" rel="noreferrer" className="underline">OpenFreeMap</a></span>
      </div>
    </div>
  );
}
