import React from "react";
import { MapContainer, TileLayer, CircleMarker, Popup } from "react-leaflet";
import "leaflet/dist/leaflet.css";
import { point } from "../../services/demoService";
export default function Map({ p, rows, focus }) {
  return (
    <MapContainer
      key={String(focus || p)}
      center={focus || p}
      zoom={focus ? 15 : 12}
      style={{ height: 350, zIndex: 0 }}
    >
      <TileLayer
        url="https://tile.openstreetmap.org/{z}/{x}/{y}.png"
        attribution="© OpenStreetMap contributors"
      />
      <CircleMarker center={p} />
      {rows.map((r, i) => (
        <CircleMarker key={i} center={point(r)} color="#dc2626" fillOpacity={1}>
          <Popup>{r.name}</Popup>
        </CircleMarker>
      ))}
    </MapContainer>
  );
}
