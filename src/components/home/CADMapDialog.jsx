import React, { useRef, useEffect } from 'react';
import { MapContainer, TileLayer, CircleMarker, Popup } from 'react-leaflet';
import 'leaflet/dist/leaflet.css';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { MapPin } from 'lucide-react';
import { styleFor, formatDuration, ON_CALL_STATUSES } from './cadConstants';

const DEFAULT_CENTER = [36.3729, -94.2088]; // Bentonville, AR

export default function CADMapDialog({ open, onClose, units, stationName }) {
  const mapRef = useRef(null);

  useEffect(() => {
    if (open && mapRef.current) {
      const t = setTimeout(() => mapRef.current.invalidateSize(), 300);
      return () => clearTimeout(t);
    }
  }, [open]);

  const points = units.filter(u => u.lat != null && u.lng != null);
  const center = points.length ? [points[0].lat, points[0].lng] : DEFAULT_CENTER;

  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent
        className="bg-slate-900 border-slate-700/50 text-white w-[95vw] max-w-2xl h-[80vh] !fixed !inset-0 !m-auto !transform-none !flex !flex-col shadow-2xl p-4 gap-3"
      >
        <DialogHeader className="flex-shrink-0">
          <DialogTitle className="flex items-center gap-2 text-base">
            <MapPin className="w-4 h-4 text-red-400" /> CAD Live Map
          </DialogTitle>
        </DialogHeader>

        <div className="relative flex-1 min-h-0 w-full rounded-lg overflow-hidden border border-slate-700 bg-slate-950">
          {open && (
            <MapContainer
              ref={mapRef}
              center={center}
              zoom={13}
              scrollWheelZoom={false}
              className="h-full w-full"
            >
              <TileLayer
                url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
                attribution="&copy; OpenStreetMap contributors"
              />
              {points.map(u => {
                const s = styleFor(u.status);
                const onCall = ON_CALL_STATUSES.includes(u.status);
                return (
                  <CircleMarker
                    key={u.unit_id}
                    center={[u.lat, u.lng]}
                    radius={onCall ? 10 : 7}
                    pathOptions={{
                      color: s.hex,
                      fillColor: s.hex,
                      fillOpacity: onCall ? 0.85 : 0.6,
                      weight: 2,
                    }}
                  >
                    <Popup>
                      <div className="text-xs">
                        <strong>{u.unit_name}</strong> · {u.type}<br />
                        <span style={{ color: s.hex }}>● {u.status}</span><br />
                        {u.address ? `📍 ${u.address}` : `🏠 ${stationName(u.station_id)}`}<br />
                        ⏱ {formatDuration(u.duration_minutes)} at status
                      </div>
                    </Popup>
                  </CircleMarker>
                );
              })}
            </MapContainer>
          )}

          {points.length === 0 && (
            <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
              <div className="bg-slate-900/85 px-4 py-2 rounded-lg text-slate-300 text-sm text-center border border-slate-700">
                Live plotting available once CAD API is connected
              </div>
            </div>
          )}
        </div>

        <p className="text-[10px] text-slate-500 flex-shrink-0">
          {points.length} of {units.length} units plotted
          {points.length === 0 ? ' — awaiting location data from CAD API' : ''}
        </p>
      </DialogContent>
    </Dialog>
  );
}