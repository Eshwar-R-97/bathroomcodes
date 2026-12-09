"use client";

import "leaflet/dist/leaflet.css";
import L from "leaflet";
import { useEffect, useMemo, useRef } from "react";
import { MapContainer, Marker, Polygon, TileLayer, Tooltip, useMap, useMapEvents } from "react-leaflet";
import type { Candidate } from "@/lib/osm";
import { MPLS_BOUNDS, MPLS_CENTER, type Place } from "@/lib/types";

type Props = {
  places: Place[];
  selected: Candidate | null;
  clickPoint: [number, number] | null;
  focus: { lat: number; lng: number; zoom?: number; key: number } | null;
  onMapClick: (lat: number, lng: number) => void;
  onPlaceClick: (p: Place) => void;
};

const pin = (active: boolean) =>
  L.divIcon({
    className: "",
    html: `<div class="joker-pin${active ? " is-active" : ""}"><span>🃏</span></div>`,
    iconSize: [34, 34],
    iconAnchor: [17, 34],
    tooltipAnchor: [0, -30],
  });

/** A dagger stabs down, punches a jagged hole, cracks spread and debris flies. */
const DEBRIS = [
  [-26, -18], [24, -22], [-30, 10], [28, 12], [-8, -30], [10, 28],
];
const stabIcon = L.divIcon({
  className: "",
  iconSize: [90, 90],
  iconAnchor: [45, 45],
  html: `<div class="stab">
    <svg class="stab-cracks" viewBox="0 0 90 90" aria-hidden="true">
      <path d="M45 45 L18 30 L8 34 M45 45 L70 22 L80 24 M45 45 L76 58 M45 45 L30 76 L24 86 M45 45 L56 80" />
    </svg>
    <div class="stab-rim"></div>
    <div class="stab-hole"></div>
    ${DEBRIS.map(([x, y]) => `<span class="stab-debris" style="--dx:${x}px;--dy:${y}px"></span>`).join("")}
    <svg class="stab-blade" viewBox="0 0 30 90" aria-hidden="true">
      <rect x="11" y="2" width="8" height="20" rx="3" fill="#6d28d9" stroke="#0b0710" stroke-width="3"/>
      <rect x="3" y="22" width="24" height="7" rx="2" fill="#39ff14" stroke="#0b0710" stroke-width="3"/>
      <path d="M8 29 L22 29 L15 88 Z" fill="#e9e4f5" stroke="#0b0710" stroke-width="3" stroke-linejoin="round"/>
      <path d="M15 31 L15 80" stroke="#ffffff" stroke-width="2"/>
    </svg>
  </div>`,
});

function ClickHandler({ onMapClick }: { onMapClick: Props["onMapClick"] }) {
  // Wait a beat so a double-click (zoom) doesn't also count as two building picks.
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useMapEvents({
    click: (e) => {
      if (timer.current) clearTimeout(timer.current);
      timer.current = setTimeout(() => onMapClick(e.latlng.lat, e.latlng.lng), 280);
    },
    dblclick: () => {
      if (timer.current) clearTimeout(timer.current);
    },
  });
  return null;
}

/** Leaflet doesn't notice when its box changes size (dock opening); tell it. */
function AutoResize() {
  const map = useMap();
  useEffect(() => {
    const ro = new ResizeObserver(() => map.invalidateSize({ animate: false }));
    ro.observe(map.getContainer());
    return () => ro.disconnect();
  }, [map]);
  return null;
}

function FlyTo({ focus }: { focus: Props["focus"] }) {
  const map = useMap();
  useEffect(() => {
    if (focus) map.flyTo([focus.lat, focus.lng], focus.zoom ?? Math.max(map.getZoom(), 18), { duration: 0.8 });
  }, [focus, map]);
  return null;
}

export default function CodeMap({ places, selected, clickPoint, focus, onMapClick, onPlaceClick }: Props) {
  const icons = useMemo(() => ({ on: pin(true), off: pin(false) }), []);
  const b = MPLS_BOUNDS;

  return (
    <MapContainer
      center={MPLS_CENTER}
      zoom={14}
      minZoom={12}
      maxZoom={19}
      maxBounds={[
        [b.south - 0.03, b.west - 0.05],
        [b.north + 0.03, b.east + 0.05],
      ]}
      className="h-full w-full joker-map"
      zoomControl={false}
    >
      <TileLayer
        attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
        url="https://tile.openstreetmap.org/{z}/{x}/{y}.png"
        maxZoom={19}
      />
      <ClickHandler onMapClick={onMapClick} />
      <FlyTo focus={focus} />
      <AutoResize />

      {selected?.outline && (
        <Polygon
          positions={selected.outline}
          pathOptions={{ color: "#39ff14", weight: 3, dashArray: "6 6", fillColor: "#39ff14", fillOpacity: 0.15 }}
        />
      )}

      {clickPoint && (
        <Marker key={clickPoint.join(",")} position={clickPoint} icon={stabIcon} interactive={false} zIndexOffset={-100} />
      )}

      {places.map((p) => (
        <Marker
          key={p.id}
          position={[p.lat, p.lng]}
          icon={selected?.id === p.id ? icons.on : icons.off}
          eventHandlers={{ click: () => onPlaceClick(p) }}
        >
          <Tooltip direction="top" className="joker-tooltip">
            <strong>{p.name}</strong>
            <span className="font-mono"> · {p.codes[0]?.code}</span>
          </Tooltip>
        </Marker>
      ))}
    </MapContainer>
  );
}
