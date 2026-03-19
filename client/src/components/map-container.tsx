import { useEffect, useRef, useState, useCallback, useMemo } from "react";
import { MapContainer as LeafletMapContainer, TileLayer, useMap, useMapEvents } from "react-leaflet";
import L from "leaflet";
import { Button } from "@/components/ui/button";
import { ZoomIn, ZoomOut, LocateFixed, MapPinPlus } from "lucide-react";
import type { Location, CommunityPin } from "@/lib/types";
import "leaflet/dist/leaflet.css";

delete (L.Icon.Default.prototype as any)._getIconUrl;
L.Icon.Default.mergeOptions({
  iconRetinaUrl: "https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-icon-2x.png",
  iconUrl: "https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-icon.png",
  shadowUrl: "https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-shadow.png",
});

const iconCache = new Map<string, L.DivIcon>();

function getMarkerIcon(location: Location, isSelected: boolean): L.DivIcon {
  const cacheKey = `${location.id}-${isSelected}-${location.photo || 'none'}`;
  const cached = iconCache.get(cacheKey);
  if (cached) return cached;

  const size = isSelected ? 48 : 40;
  const borderWidth = isSelected ? 3 : 2;

  let icon: L.DivIcon;
  if (location.photo) {
    icon = L.divIcon({
      html: `
        <div style="width:${size}px;height:${size}px;border-radius:50%;border:${borderWidth}px solid ${isSelected ? 'hsl(var(--primary))' : '#fff'};overflow:hidden;box-shadow:0 2px 8px rgba(0,0,0,0.3);transition:all 0.2s;cursor:pointer;${isSelected ? 'transform:scale(1.1);' : ''}">
          <img src="${location.photo}" alt="${location.name}" style="width:100%;height:100%;object-fit:cover;" onerror="this.parentElement.innerHTML='<div style=\\'width:100%;height:100%;background:#374151;display:flex;align-items:center;justify-content:center;color:white;font-size:14px;font-weight:600;\\'>${location.name.charAt(0)}</div>'" />
        </div>
      `,
      className: "custom-marker-icon",
      iconSize: [size, size],
      iconAnchor: [size / 2, size],
      popupAnchor: [0, -size],
    });
  } else {
    icon = L.divIcon({
      html: `
        <div style="width:${size}px;height:${size}px;border-radius:50%;border:${borderWidth}px solid ${isSelected ? 'hsl(var(--primary))' : '#fff'};background:#374151;display:flex;align-items:center;justify-content:center;box-shadow:0 2px 8px rgba(0,0,0,0.3);transition:all 0.2s;cursor:pointer;${isSelected ? 'transform:scale(1.1);' : ''}">
          <span style="color:white;font-size:16px;font-weight:600;">${location.name.charAt(0)}</span>
        </div>
      `,
      className: "custom-marker-icon",
      iconSize: [size, size],
      iconAnchor: [size / 2, size],
      popupAnchor: [0, -size],
    });
  }

  iconCache.set(cacheKey, icon);
  return icon;
}

function escapeHtml(str: string): string {
  const div = document.createElement("div");
  div.textContent = str;
  return div.innerHTML;
}

function getCommunityPinIcon(isPromoted: boolean): L.DivIcon {
  const color = isPromoted ? "#10b981" : "hsl(230, 100%, 40%)";
  return L.divIcon({
    html: `
      <div style="position:relative;width:30px;height:42px;cursor:pointer;">
        <svg viewBox="0 0 30 42" width="30" height="42" xmlns="http://www.w3.org/2000/svg">
          <path d="M15 0C6.72 0 0 6.72 0 15c0 10.5 15 27 15 27s15-16.5 15-27C30 6.72 23.28 0 15 0z" fill="${color}" />
          <circle cx="15" cy="14" r="6" fill="white" opacity="0.9" />
        </svg>
      </div>
    `,
    className: "community-pin-icon",
    iconSize: [30, 42],
    iconAnchor: [15, 42],
    popupAnchor: [0, -42],
  });
}

function createCommunityPinPopup(pin: CommunityPin, isDev: boolean): string {
  const date = new Date(pin.createdAt).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
  const safeName = escapeHtml(pin.placeName);
  const safeMessage = escapeHtml(pin.message);
  const safeAuthor = pin.authorName ? escapeHtml(pin.authorName) : "";
  const promotedBadge = pin.promoted ? `<span class="inline-flex items-center px-1.5 py-0.5 rounded-md bg-green-100 text-green-700 text-[10px] font-medium ml-1">Visited</span>` : "";
  const adminActions = isDev && !pin.promoted ? `
    <div class="flex gap-2 mt-2 pt-2 border-t border-gray-100">
      <button class="pin-promote text-[11px] text-green-600 hover:text-green-800 font-medium" data-pin-id="${pin.id}">Promote to Real Pin</button>
      <button class="pin-delete text-[11px] text-red-500 hover:text-red-700 font-medium" data-pin-id="${pin.id}">Delete</button>
    </div>
  ` : "";

  const safeAddress = escapeHtml(pin.address || "");
  const imageHtml = pin.imageUrl ? `<img src="${escapeHtml(pin.imageUrl)}" alt="${safeName}" class="w-full h-32 object-cover rounded-md mb-2" onerror="this.style.display='none'" />` : "";

  return `
    <div class="p-3 min-w-[200px] max-w-[280px]">
      ${imageHtml}
      <div class="mb-1">
        <h3 class="font-semibold text-gray-900 text-sm leading-tight font-bubble">
          ${safeName}${promotedBadge}
        </h3>
        ${safeAddress ? `<div class="text-[11px] text-gray-500 mt-0.5">${safeAddress}</div>` : ""}
        <span class="text-[10px] text-gray-400">${date} by ${safeAuthor || "Anonymous"}</span>
      </div>
      <p class="text-xs text-gray-600 leading-relaxed">${safeMessage}</p>
      ${adminActions}
    </div>
  `;
}

function createPopupContent(location: Location): string {
  const photoHtml = location.photo
    ? `<img src="${location.photo}" alt="${location.name}" class="w-10 h-10 sm:w-12 sm:h-12 rounded-xl object-cover flex-shrink-0" onerror="this.style.display='none'" />`
    : `<div class="w-10 h-10 sm:w-12 sm:h-12 rounded-xl bg-gray-100 flex items-center justify-center text-lg sm:text-xl flex-shrink-0">☕</div>`;

  return `
    <div class="p-3 sm:p-4 min-w-[240px] sm:min-w-[280px] max-w-[280px] sm:max-w-[320px]">
      <div class="flex items-start gap-2 sm:gap-3 mb-2 sm:mb-3">
        ${photoHtml}
        <div class="flex-1 min-w-0">
          <h3 class="font-semibold text-gray-900 text-sm leading-tight truncate pr-1 sm:pr-2 mb-1 font-bubble">
            ${location.name}
          </h3>
        </div>
      </div>
      <div class="flex items-center justify-end gap-3 pt-2 border-t border-gray-100">
        <button class="popup-view-more inline-flex items-center text-xs text-gray-600 hover:text-gray-900 font-medium flex-shrink-0" data-location-id="${location.id}">
          View More
        </button>
        <button class="popup-directions inline-flex items-center text-xs text-blue-600 hover:text-blue-800 font-medium flex-shrink-0" data-address="${encodeURIComponent(location.address)}">
          Directions
        </button>
      </div>
    </div>
  `;
}

function BoundsReporter({ onBoundsChange }: { onBoundsChange: (bounds: { north: number; south: number; east: number; west: number }) => void }) {
  const map = useMap();
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const onBoundsChangeRef = useRef(onBoundsChange);
  onBoundsChangeRef.current = onBoundsChange;

  const reportBounds = useCallback(() => {
    if (timerRef.current) clearTimeout(timerRef.current);
    timerRef.current = setTimeout(() => {
      const bounds = map.getBounds();
      onBoundsChangeRef.current({
        north: bounds.getNorth(),
        south: bounds.getSouth(),
        east: bounds.getEast(),
        west: bounds.getWest(),
      });
    }, 150);
  }, [map]);

  useMapEvents({
    moveend: reportBounds,
    zoomend: reportBounds,
  });

  useEffect(() => {
    reportBounds();
  }, []);

  return null;
}

interface MapContainerProps {
  locations: Location[];
  communityPins: CommunityPin[];
  selectedLocation: Location | null;
  centerOnSelect: boolean;
  selectTrigger: number;
  onLocationSelect: (location: Location) => void;
  onViewMore: (location: Location) => void;
  onBoundsChange: (bounds: { north: number; south: number; east: number; west: number }) => void;
  theme: "light" | "dark";
  onPromotePin?: (id: number) => void;
  onDeletePin?: (id: number) => void;
  isDevelopment: boolean;
}

export function MapContainer({
  locations,
  communityPins,
  selectedLocation,
  centerOnSelect,
  selectTrigger,
  onLocationSelect,
  onViewMore,
  onBoundsChange,
  theme,
  onPromotePin,
  onDeletePin,
  isDevelopment,
}: MapContainerProps) {
  const mapRef = useRef<L.Map | null>(null);
  const [mapReady, setMapReady] = useState(false);
  const markersLayerRef = useRef<L.LayerGroup | null>(null);
  const markerMapRef = useRef<Map<number, L.Marker>>(new Map());
  const communityLayerRef = useRef<L.LayerGroup | null>(null);
  const communityMarkerMapRef = useRef<Map<number, L.Marker>>(new Map());
  const userMarkerRef = useRef<L.Marker | null>(null);
  const [userLocation, setUserLocation] = useState<[number, number] | null>(null);
  const onViewMoreRef = useRef(onViewMore);
  const onLocationSelectRef = useRef(onLocationSelect);
  onViewMoreRef.current = onViewMore;
  onLocationSelectRef.current = onLocationSelect;

  const mapRefCallback = useCallback((map: L.Map | null) => {
    mapRef.current = map;
    if (map) setMapReady(true);
  }, []);

  const handleZoomIn = useCallback(() => {
    mapRef.current?.zoomIn();
  }, []);

  const handleZoomOut = useCallback(() => {
    mapRef.current?.zoomOut();
  }, []);

  const handleLocateUser = useCallback(() => {
    if ("geolocation" in navigator) {
      navigator.geolocation.getCurrentPosition(
        (position) => {
          const coords: [number, number] = [position.coords.latitude, position.coords.longitude];
          setUserLocation(coords);
          mapRef.current?.setView(coords, 15);
        },
        (error) => {
          console.error("Error getting user location:", error);
        }
      );
    }
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapReady) return;

    if (!markersLayerRef.current) {
      markersLayerRef.current = L.layerGroup().addTo(map);
    }
    const layerGroup = markersLayerRef.current;

    const currentIds = new Set(
      locations.filter(l => l.latitude && l.longitude).map(l => l.id)
    );
    const existingIds = new Set(markerMapRef.current.keys());

    existingIds.forEach(id => {
      if (!currentIds.has(id)) {
        const marker = markerMapRef.current.get(id);
        if (marker) {
          marker.off();
          layerGroup.removeLayer(marker);
          markerMapRef.current.delete(id);
        }
      }
    });

    locations
      .filter(l => l.latitude && l.longitude)
      .forEach(location => {
        const isSelected = selectedLocation?.id === location.id;
        const existingMarker = markerMapRef.current.get(location.id);

        if (existingMarker) {
          existingMarker.setIcon(getMarkerIcon(location, isSelected));
        } else {
          const marker = L.marker(
            [location.latitude!, location.longitude!],
            { icon: getMarkerIcon(location, isSelected) }
          );

          const popup = L.popup({ closeButton: true, className: 'custom-leaflet-popup' })
            .setContent(createPopupContent(location));
          marker.bindPopup(popup);

          marker.on('click', () => {
            onLocationSelectRef.current(location);
          });

          marker.on('popupopen', () => {
            const container = popup.getElement();
            if (!container) return;
            const viewMoreBtn = container.querySelector('.popup-view-more');
            const directionsBtn = container.querySelector('.popup-directions');
            if (viewMoreBtn) {
              const newBtn = viewMoreBtn.cloneNode(true);
              viewMoreBtn.parentNode?.replaceChild(newBtn, viewMoreBtn);
              newBtn.addEventListener('click', () => onViewMoreRef.current(location));
            }
            if (directionsBtn) {
              const newBtn = directionsBtn.cloneNode(true);
              directionsBtn.parentNode?.replaceChild(newBtn, directionsBtn);
              newBtn.addEventListener('click', () => {
                window.open(`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(location.address)}`, '_blank');
              });
            }
          });

          marker.addTo(layerGroup);
          markerMapRef.current.set(location.id, marker);
        }
      });
  }, [locations, selectedLocation?.id, mapReady]);

  const onPromotePinRef = useRef(onPromotePin);
  const onDeletePinRef = useRef(onDeletePin);
  onPromotePinRef.current = onPromotePin;
  onDeletePinRef.current = onDeletePin;

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapReady) return;
    const pins = communityPins || [];

    if (!communityLayerRef.current) {
      communityLayerRef.current = L.layerGroup().addTo(map);
    }
    const layerGroup = communityLayerRef.current;

    const currentIds = new Set(pins.map(p => p.id));
    const existingIds = new Set(communityMarkerMapRef.current.keys());

    existingIds.forEach(id => {
      if (!currentIds.has(id)) {
        const marker = communityMarkerMapRef.current.get(id);
        if (marker) {
          marker.off();
          layerGroup.removeLayer(marker);
          communityMarkerMapRef.current.delete(id);
        }
      }
    });

    pins.forEach(pin => {
      const existing = communityMarkerMapRef.current.get(pin.id);
      if (existing) {
        existing.setIcon(getCommunityPinIcon(pin.promoted || false));
        const popup = existing.getPopup();
        if (popup) {
          popup.setContent(createCommunityPinPopup(pin, isDevelopment));
        }
      } else {
        const marker = L.marker([pin.latitude, pin.longitude], {
          icon: getCommunityPinIcon(pin.promoted || false),
        });

        const popup = L.popup({ closeButton: true, className: "custom-leaflet-popup" })
          .setContent(createCommunityPinPopup(pin, isDevelopment));
        marker.bindPopup(popup);

        marker.on("popupopen", () => {
          const container = popup.getElement();
          if (!container) return;
          const promoteBtn = container.querySelector(".pin-promote");
          const deleteBtn = container.querySelector(".pin-delete");
          if (promoteBtn) {
            const newBtn = promoteBtn.cloneNode(true);
            promoteBtn.parentNode?.replaceChild(newBtn, promoteBtn);
            newBtn.addEventListener("click", () => onPromotePinRef.current?.(pin.id));
          }
          if (deleteBtn) {
            const newBtn = deleteBtn.cloneNode(true);
            deleteBtn.parentNode?.replaceChild(newBtn, deleteBtn);
            newBtn.addEventListener("click", () => onDeletePinRef.current?.(pin.id));
          }
        });

        marker.addTo(layerGroup);
        communityMarkerMapRef.current.set(pin.id, marker);
      }
    });
  }, [communityPins, mapReady, isDevelopment]);

  useEffect(() => {
    return () => {
      markerMapRef.current.forEach(marker => {
        marker.off();
        marker.remove();
      });
      markerMapRef.current.clear();
      if (markersLayerRef.current) {
        markersLayerRef.current.remove();
        markersLayerRef.current = null;
      }
      communityMarkerMapRef.current.forEach(marker => {
        marker.off();
        marker.remove();
      });
      communityMarkerMapRef.current.clear();
      if (communityLayerRef.current) {
        communityLayerRef.current.remove();
        communityLayerRef.current = null;
      }
      if (userMarkerRef.current) {
        userMarkerRef.current.off();
        userMarkerRef.current.remove();
        userMarkerRef.current = null;
      }
    };
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapReady || !userLocation) return;

    if (userMarkerRef.current) {
      userMarkerRef.current.setLatLng(userLocation);
    } else {
      userMarkerRef.current = L.marker(userLocation, {
        icon: L.divIcon({
          html: `
            <div style="display:flex;align-items:center;justify-content:center;width:16px;height:16px;background:#3b82f6;border-radius:50%;border:2px solid white;box-shadow:0 2px 8px rgba(0,0,0,0.3);">
              <div style="width:8px;height:8px;background:#2563eb;border-radius:50%;"></div>
            </div>
          `,
          className: "user-location-marker",
          iconSize: [16, 16],
          iconAnchor: [8, 8],
        }),
      });
      userMarkerRef.current.bindPopup('<div class="p-2"><h3 class="font-semibold text-gray-900 font-bubble">Your Location</h3></div>');
      userMarkerRef.current.addTo(map);
    }
  }, [userLocation]);

  useEffect(() => {
    const map = mapRef.current;
    if (!mapReady || !centerOnSelect || !selectedLocation || !selectedLocation.latitude || !selectedLocation.longitude || !map) return;

    map.setView(
      [selectedLocation.latitude, selectedLocation.longitude],
      Math.max(map.getZoom(), 15),
      { animate: false }
    );

    const marker = markerMapRef.current.get(selectedLocation.id);
    if (marker) {
      setTimeout(() => {
        marker.openPopup();
      }, 100);
    }
  }, [selectTrigger]);

  return (
    <div className="flex-1 relative h-full w-full">
      <LeafletMapContainer
        center={[37.7749, -122.4194]}
        zoom={13}
        className="w-full h-full absolute inset-0"
        zoomControl={false}
        attributionControl={false}
        ref={mapRefCallback}
      >
        <TileLayer
          url="https://{s}.basemaps.cartocdn.com/light_all/{z}/{x}/{y}{r}.png"
          attribution=""
          maxZoom={20}
        />
        <BoundsReporter onBoundsChange={onBoundsChange} />
      </LeafletMapContainer>

      <div className="absolute top-4 right-4 z-[1001] space-y-2">
        <div className="bg-background rounded-lg shadow-lg border border-border overflow-hidden">
          <Button
            variant="ghost"
            size="icon"
            onClick={handleZoomIn}
            className="w-10 h-10 rounded-none border-b border-border"
          >
            <ZoomIn className="w-4 h-4" />
          </Button>
          <Button
            variant="ghost"
            size="icon"
            onClick={handleZoomOut}
            className="w-10 h-10 rounded-none"
          >
            <ZoomOut className="w-4 h-4" />
          </Button>
        </div>

        <Button
          variant="outline"
          size="icon"
          onClick={handleLocateUser}
          className="w-10 h-10 shadow-lg"
        >
          <LocateFixed className="w-4 h-4" />
        </Button>
      </div>
    </div>
  );
}
