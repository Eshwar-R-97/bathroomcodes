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

const clickIcon = L.divIcon({
  className: "",
  html: `<div class="click-ping"></div>`,
  iconSize: [22, 22],
  iconAnchor: [11, 11],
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

      {selected?.outline && (
        <Polygon
          positions={selected.outline}
          pathOptions={{ color: "#39ff14", weight: 3, dashArray: "6 6", fillColor: "#39ff14", fillOpacity: 0.15 }}
        />
      )}

      {clickPoint && !selected && <Marker position={clickPoint} icon={clickIcon} interactive={false} />}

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
