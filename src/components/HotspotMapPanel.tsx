import React, { useEffect, useMemo, useRef, useState } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import {
  Check,
  Copy,
  Flame,
  LocateFixed,
  Mail,
  MessageCircle,
  Send,
  Upload,
} from 'lucide-react';
import type {
  ComplaintMessage,
  HotspotCategory,
  HotspotReport,
  HouseholdProfile,
} from '../types/cleanbreath.ts';

interface HotspotMapPanelProps {
  profile: HouseholdProfile;
}

interface HotspotCluster {
  key: string;
  lat: number;
  lon: number;
  items: HotspotReport[];
}

function clusterHotspots(items: HotspotReport[]): HotspotCluster[] {
  const clusters: HotspotCluster[] = [];
  for (const item of items) {
    const existing = clusters.find(
      (c) => Math.abs(c.lat - item.lat) < 0.015 && Math.abs(c.lon - item.lon) < 0.015
    );
    if (existing) {
      existing.items.push(item);
    } else {
      clusters.push({
        key: item.id,
        lat: item.lat,
        lon: item.lon,
        items: [item],
      });
    }
  }
  return clusters;
}

export const HotspotMapPanel: React.FC<HotspotMapPanelProps> = ({ profile }) => {
  const mapContainerRef = useRef<HTMLDivElement | null>(null);
  const mapInstanceRef = useRef<L.Map | null>(null);
  const markerLayerRef = useRef<L.LayerGroup | null>(null);

  const [hotspots, setHotspots] = useState<HotspotReport[]>([]);
  const [category, setCategory] = useState<HotspotCategory>('leaf');
  const [areaLabel, setAreaLabel] = useState(profile.area || profile.city);
  const [description, setDescription] = useState('');
  const [pinLat, setPinLat] = useState(profile.lat);
  const [pinLon, setPinLon] = useState(profile.lon);
  const [photoDataUrl, setPhotoDataUrl] = useState<string | undefined>(undefined);
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [generatedComplaint, setGeneratedComplaint] = useState<ComplaintMessage | null>(null);
  const [copiedComplaint, setCopiedComplaint] = useState(false);

  useEffect(() => {
    fetch('/api/hotspots')
      .then((r) => r.json())
      .then((data) => {
        if (Array.isArray(data?.hotspots)) {
          setHotspots(data.hotspots as HotspotReport[]);
        }
      })
      .catch(() => {
        // Ignore offline initial fetch failure
      });
  }, []);

  // Initialize Leaflet map once
  useEffect(() => {
    if (!mapContainerRef.current || mapInstanceRef.current) return;
    const map = L.map(mapContainerRef.current, {
      center: [profile.lat, profile.lon],
      zoom: 12,
      scrollWheelZoom: false,
    });

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '© OpenStreetMap contributors',
      maxZoom: 18,
    }).addTo(map);

    const layerGroup = L.layerGroup().addTo(map);
    map.on('click', (e: L.LeafletMouseEvent) => {
      setPinLat(Math.round(e.latlng.lat * 10000) / 10000);
      setPinLon(Math.round(e.latlng.lng * 10000) / 10000);
    });

    mapInstanceRef.current = map;
    markerLayerRef.current = layerGroup;

    return () => {
      map.remove();
      mapInstanceRef.current = null;
      markerLayerRef.current = null;
    };
  }, [profile.lat, profile.lon]);

  const clusters = useMemo(() => clusterHotspots(hotspots), [hotspots]);

  // Render clustered hotspot markers + current selection pin
  useEffect(() => {
    const layer = markerLayerRef.current;
    if (!layer) return;
    layer.clearLayers();

    for (const cluster of clusters) {
      const count = cluster.items.length;
      const latest = cluster.items[0];
      const color =
        latest.category === 'waste'
          ? '#dc2626'
          : latest.category === 'crop'
            ? '#9333ea'
            : '#ea580c';

      const marker = L.circleMarker([cluster.lat, cluster.lon], {
        radius: Math.min(20, 8 + count * 3),
        color,
        fillColor: color,
        fillOpacity: 0.45,
        weight: 2,
      });

      const popupLines = cluster.items
        .slice(0, 3)
        .map(
          (i) =>
            `<div><strong>${i.category.toUpperCase()} · ${i.areaLabel}</strong><br/>${i.description}</div>`
        )
        .join('<hr style="margin:6px 0;border-color:#e2e8f0"/>');
      marker.bindPopup(
        `<div style="font-size:12px;line-height:1.4;max-width:220px;">${
          count > 1 ? `<div><strong>${count} clustered reports nearby</strong></div>` : ''
        }${popupLines}</div>`
      );
      marker.addTo(layer);
    }

    const pinMarker = L.circleMarker([pinLat, pinLon], {
      radius: 7,
      color: '#0d9488',
      fillColor: '#14b8a6',
      fillOpacity: 0.9,
      weight: 2,
    });
    pinMarker.bindPopup('Selected report location');
    pinMarker.addTo(layer);
  }, [clusters, pinLat, pinLon]);

  const handleUseCurrentLocation = () => {
    if (!navigator.geolocation) {
      setSubmitError('Geolocation unavailable in this browser; click the map to drop a pin.');
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const lat = Math.round(pos.coords.latitude * 10000) / 10000;
        const lon = Math.round(pos.coords.longitude * 10000) / 10000;
        setPinLat(lat);
        setPinLon(lon);
        mapInstanceRef.current?.setView([lat, lon], 14);
      },
      () => {
        setSubmitError('Location permission denied; click on the map to adjust the pin.');
      },
      { timeout: 6000 }
    );
  };

  const handlePhotoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setPhotoDataUrl(reader.result);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleSubmitHotspot = async (e: React.FormEvent) => {
    e.preventDefault();
    if (areaLabel.trim().length < 2 || description.trim().length < 4) {
      setSubmitError('Please provide an area landmark and a brief description (4+ chars).');
      return;
    }
    setSubmitting(true);
    setSubmitError(null);

    try {
      const res = await fetch('/api/hotspots', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          category,
          city: profile.city,
          areaLabel: areaLabel.trim(),
          lat: pinLat,
          lon: pinLon,
          description: description.trim(),
          photoDataUrl,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setSubmitError(data.error || 'Could not submit hotspot report.');
        return;
      }
      if (data.report) {
        setHotspots((prev) => [data.report as HotspotReport, ...prev]);
      }
      if (data.complaint) {
        setGeneratedComplaint(data.complaint as ComplaintMessage);
      }
      setDescription('');
      setPhotoDataUrl(undefined);
    } catch {
      setSubmitError('Network error submitting report.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleCopyComplaint = async () => {
    if (!generatedComplaint) return;
    const text = `${generatedComplaint.subject}\n\n${generatedComplaint.messageBody}`;
    try {
      await navigator.clipboard.writeText(text);
      setCopiedComplaint(true);
      setTimeout(() => setCopiedComplaint(false), 2000);
    } catch {
      // Ignore
    }
  };

  return (
    <section
      aria-labelledby="hotspot-map-heading"
      className="rounded-lg border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900 space-y-5 no-print"
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <Flame className="w-4 h-4 text-amber-600 dark:text-amber-400" aria-hidden="true" />
            <h2
              id="hotspot-map-heading"
              className="font-display text-base font-bold text-slate-900 dark:text-white"
            >
              Local Burning Hotspot Reporting & Civic Draft
            </h2>
          </div>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Log open waste, dry leaf, or crop-residue burning to warn neighbors and prepare a civic complaint message. Report responsibly: do not name private individuals or share phone numbers (PII is automatically stripped).
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Map & Clustered Markers */}
        <div className="lg:col-span-7 space-y-3">
          <div
            ref={mapContainerRef}
            data-testid="hotspot-leaflet-map"
            className="h-72 w-full rounded-xl border border-slate-200 dark:border-slate-700 z-0"
          />
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400">
            <span>
              Click map to move report pin ({pinLat.toFixed(4)}, {pinLon.toFixed(4)}) · {hotspots.length} recent reports ({clusters.length} clusters)
            </span>
            <button
              type="button"
              onClick={handleUseCurrentLocation}
              className="inline-flex items-center gap-1 font-medium text-teal-700 hover:underline dark:text-teal-300"
            >
              <LocateFixed className="w-3.5 h-3.5" aria-hidden="true" />
              Use my GPS pin
            </button>
          </div>

          <div className="divide-y divide-slate-100 rounded-xl border border-slate-200 px-4 dark:divide-slate-800 dark:border-slate-800 max-h-56 overflow-y-auto">
            {hotspots.length === 0 ? (
              <p className="py-4 text-xs text-slate-500 dark:text-slate-400">
                No burning hotspots logged yet. Click anywhere on the map or use your GPS pin to report an open fire.
              </p>
            ) : (
              hotspots.slice(0, 6).map((h) => (
                <div key={h.id} className="py-2.5 flex items-start justify-between gap-3 text-xs">
                  <div>
                    <p className="font-semibold text-slate-900 dark:text-white">
                      <span className="uppercase text-orange-700 dark:text-orange-300 mr-1.5">
                        {h.category}
                      </span>
                      · {h.areaLabel}, {h.city}
                    </p>
                    <p className="text-slate-600 dark:text-slate-300 mt-0.5">{h.description}</p>
                  </div>
                  <span className="font-mono text-[11px] text-slate-400 shrink-0">
                    {new Date(h.reportedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                  </span>
                </div>
              ))
            )}
          </div>
        </div>

        {/* Report Form & Ready-to-Send Complaint */}
        <div className="lg:col-span-5 space-y-4">
          <form
            onSubmit={handleSubmitHotspot}
            className="rounded-xl border border-slate-200 bg-slate-50 p-4 dark:border-slate-800 dark:bg-slate-950 space-y-3"
          >
            <h3 className="font-display text-sm font-bold text-slate-900 dark:text-white">
              Report Open Burning Nearby
            </h3>

            <div className="grid grid-cols-3 gap-2">
              {(
                [
                  { id: 'leaf', label: 'Leaf Fire' },
                  { id: 'waste', label: 'Waste/Plastic' },
                  { id: 'crop', label: 'Crop Residue' },
                ] as const
              ).map((cat) => (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => setCategory(cat.id)}
                  className={`rounded-lg border py-2 text-xs font-medium min-h-[38px] ${
                    category === cat.id
                      ? 'border-orange-600 bg-orange-600 text-white'
                      : 'border-slate-300 bg-white text-slate-700 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200'
                  }`}
                >
                  {cat.label}
                </button>
              ))}
            </div>

            <div>
              <label
                htmlFor="hotspot-area"
                className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1"
              >
                Landmark / Road / Sector
              </label>
              <input
                id="hotspot-area"
                type="text"
                value={areaLabel}
                onChange={(e) => setAreaLabel(e.target.value)}
                placeholder="e.g., Park Gate 2, Green Park"
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-white min-h-[40px]"
              />
            </div>

            <div>
              <label
                htmlFor="hotspot-desc"
                className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1"
              >
                What is burning? (Avoid names/phone numbers)
              </label>
              <textarea
                id="hotspot-desc"
                rows={2}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="e.g., Pile of dry leaves & plastic bags smoldering near boundary."
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
              />
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2">
              <label className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 cursor-pointer min-h-[38px]">
                <Upload className="w-3.5 h-3.5" aria-hidden="true" />
                {photoDataUrl ? 'Photo attached ✓' : 'Optional photo'}
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  onChange={handlePhotoUpload}
                  className="hidden"
                />
              </label>

              <button
                type="submit"
                disabled={submitting}
                className="inline-flex items-center gap-1.5 rounded-xl bg-teal-600 px-4 py-2 text-xs font-semibold text-white hover:bg-teal-700 disabled:opacity-50 min-h-[40px]"
              >
                <Send className="w-3.5 h-3.5" aria-hidden="true" />
                {submitting ? 'Submitting...' : 'Log & Draft Complaint'}
              </button>
            </div>

            {submitError && (
              <p role="alert" className="text-xs text-rose-600 dark:text-rose-400">
                {submitError}
              </p>
            )}
          </form>

          {generatedComplaint && (
            <div className="rounded-xl border border-teal-300 bg-teal-50/60 p-4 dark:border-teal-800 dark:bg-teal-950/30 space-y-2.5 text-xs">
              <p className="font-bold text-slate-900 dark:text-white">
                Ready-to-Send Civic Complaint ({generatedComplaint.suggestedHelpline})
              </p>
              <p className="font-semibold text-slate-800 dark:text-slate-100">
                Subject: {generatedComplaint.subject}
              </p>
              <p className="text-slate-700 dark:text-slate-200 leading-relaxed">
                {generatedComplaint.messageBody}
              </p>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                {generatedComplaint.disclaimer}
              </p>
              <div className="flex flex-wrap gap-2 pt-1">
                <button
                  type="button"
                  onClick={handleCopyComplaint}
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-3 py-1.5 font-semibold text-slate-800 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 min-h-[36px]"
                >
                  {copiedComplaint ? <Check className="w-3.5 h-3.5 text-teal-600" /> : <Copy className="w-3.5 h-3.5" />}
                  {copiedComplaint ? 'Copied' : 'Copy Message'}
                </button>
                <a
                  href={`https://wa.me/?text=${encodeURIComponent(
                    `${generatedComplaint.subject}\n${generatedComplaint.messageBody}`
                  )}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-3 py-1.5 font-semibold text-white hover:bg-emerald-700 min-h-[36px]"
                >
                  <MessageCircle className="w-3.5 h-3.5" aria-hidden="true" />
                  WhatsApp
                </a>
                <a
                  href={`mailto:?subject=${encodeURIComponent(
                    generatedComplaint.subject
                  )}&body=${encodeURIComponent(generatedComplaint.messageBody)}`}
                  className="inline-flex items-center gap-1 rounded-lg bg-slate-900 px-3 py-1.5 font-semibold text-white hover:bg-slate-800 dark:bg-teal-700 min-h-[36px]"
                >
                  <Mail className="w-3.5 h-3.5" aria-hidden="true" />
                  Email Civic Desk
                </a>
              </div>
            </div>
          )}
        </div>
      </div>
    </section>
  );
};
