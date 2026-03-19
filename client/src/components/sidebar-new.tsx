import { useState } from "react";
import { SearchInput } from "./search-input";
import { LocationCard } from "./location-card";
import { Skeleton } from "@/components/ui/skeleton";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { RefreshCw, Wifi, Plug, Armchair, Sun, Music, Trees, Sparkles, Sunrise, Moon, Calendar, MapPin, ChevronDown, Coffee } from "lucide-react";
import type { Location } from "@/lib/types";

const TAG_GROUPS = [
  {
    label: "Features",
    tags: [
      { key: "hasWifi", name: "Wifi", icon: Wifi },
      { key: "hasSockets", name: "Sockets", icon: Plug },
      { key: "hasTablesSeats", name: "Tables & Seats", icon: Armchair },
      { key: "hasOutdoorSeating", name: "Outdoor Seating", icon: Sun },
    ],
  },
  {
    label: "Vibes",
    tags: [
      { key: "hasMusic", name: "Music", icon: Music },
      { key: "hasAesthetic", name: "Aesthetic", icon: Sparkles },
      { key: "hasSocial", name: "Social", icon: MapPin },
      { key: "hasWork", name: "Work", icon: Armchair },
      { key: "hasReading", name: "Reading", icon: MapPin },
    ],
  },
  {
    label: "Hours",
    tags: [
      { key: "hasEarlyBird", name: "Early Bird", icon: Sunrise },
      { key: "hasLateNight", name: "Closes Late", icon: Moon },
      { key: "hasWeekendHours", name: "Weekend Hours", icon: Calendar },
    ],
  },
] as const;

interface SidebarProps {
  locations: Location[];
  isLoading: boolean;
  searchQuery: string;
  onSearchChange: (query: string) => void;
  selectedLocation: Location | null;
  onLocationSelect: (location: Location) => void;
  onViewMore: (location: Location) => void;
  allLocations: Location[];
  isDevelopment: boolean;
  onSync: () => void;
  isSyncing: boolean;
  isMobile?: boolean;
  selectedTags: Set<string>;
  onTagToggle: (tagKey: string) => void;
  selectedTypes?: Set<string>;
  onTypeToggle?: (typeKey: string) => void;
}

export function Sidebar({
  locations,
  isLoading,
  searchQuery,
  onSearchChange,
  selectedLocation,
  onLocationSelect,
  onViewMore,
  allLocations,
  isDevelopment,
  onSync,
  isSyncing,
  isMobile = false,
  selectedTags,
  onTagToggle,
  selectedTypes,
  onTypeToggle,
}: SidebarProps) {
  const [collapsedGroups, setCollapsedGroups] = useState<Set<string>>(new Set([...TAG_GROUPS.map(g => g.label)]));

  const toggleGroup = (label: string) => {
    setCollapsedGroups((prev) => {
      const next = new Set(prev);
      if (next.has(label)) {
        next.delete(label);
      } else {
        next.add(label);
      }
      return next;
    });
  };

  const filteredLocations = locations;

  if (isLoading) {
    return (
      <div className="w-full bg-background flex flex-col relative z-10 h-full">
        <div className="p-6">
          <Skeleton className="h-8 w-32 mb-6" />
          <Skeleton className="h-10 w-full mb-4" />
          <div className="flex flex-wrap gap-2">
            {Array.from({ length: 4 }).map((_, i) => (
              <Skeleton key={i} className="h-7 w-20" />
            ))}
          </div>
        </div>
        <div className="flex-1 px-6 space-y-3">
          {Array.from({ length: 3 }).map((_, i) => (
            <Skeleton key={i} className="h-24 w-full rounded-xl" />
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="w-full bg-background paper-texture flex flex-col relative z-10 h-full overflow-hidden">
      <div className={`p-4 sm:p-6 pb-3 sm:pb-4`}>
        <div className="hidden md:flex items-center justify-between mb-6">
          <div className="flex items-center space-x-3">
            <h1 className="text-4xl text-foreground font-bubble font-bold">Coffee Club</h1>
          </div>
          
          <div className="flex items-center space-x-1">
            {isDevelopment && (
              <Button
                variant="ghost"
                size="sm"
                onClick={onSync}
                disabled={isSyncing}
                className="h-8 w-8 p-0"
              >
                <RefreshCw className={`w-4 h-4 ${isSyncing ? 'animate-spin' : ''}`} />
              </Button>
            )}
          </div>
        </div>

        <SearchInput
          value={searchQuery}
          onChange={onSearchChange}
          placeholder="Search spots..."
          className="mb-4"
        />
        
        <div className="space-y-3">
          {TAG_GROUPS.map((group) => {
            const isCollapsed = collapsedGroups.has(group.label);
            return (
              <div key={group.label}>
                <button
                  onClick={() => toggleGroup(group.label)}
                  className="flex items-center justify-between w-full text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-1.5 hover:text-foreground transition-colors font-bubble"
                >
                  {group.label}
                  <ChevronDown className={`w-3.5 h-3.5 transition-transform duration-200 ${isCollapsed ? '-rotate-90' : ''}`} />
                </button>
                {!isCollapsed && (
                  <div className="flex flex-wrap gap-1.5">
                    {group.tags.map((tag) => {
                      const Icon = tag.icon;
                      const isSelected = selectedTags.has(tag.key);
                      return (
                        <Badge
                          key={tag.key}
                          variant={isSelected ? "default" : "outline"}
                          className={`text-xs font-medium cursor-pointer transition-all duration-200 hover:scale-105 hover:shadow-sm active:scale-95 touch-manipulation min-h-[28px] hand-drawn-badge ${
                            isSelected
                              ? 'bg-primary text-primary-foreground shadow-sm scale-105'
                              : 'bg-background hover:bg-muted/60 hover:border-border/80 active:bg-muted/80'
                          }`}
                          onClick={() => onTagToggle(tag.key)}
                        >
                          <Icon className="w-3.5 h-3.5 mr-1" />
                          <span className="truncate max-w-[80px] sm:max-w-none">{tag.name}</span>
                        </Badge>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>

      <div className="px-4 sm:px-6 pb-3">
        <div className="text-sm text-muted-foreground">
          {filteredLocations.length} {filteredLocations.length === 1 ? 'spot' : 'spots'}
          {selectedTags.size > 0 && ` filtered`}
        </div>
      </div>

      <div className="flex-1 overflow-y-auto px-4 sm:px-6 pb-6 sidebar-scroll">
        {filteredLocations.length === 0 ? (
          <div className="text-center py-12">
            <div className="text-4xl mb-4">
              <MapPin className="w-10 h-10 mx-auto text-muted-foreground" />
            </div>
            {allLocations.length === 0 ? (
              <>
                <h3 className="text-lg font-semibold text-foreground mb-2 font-bubble">Loading spots...</h3>
                <p className="text-sm text-muted-foreground leading-relaxed">
                  Fetching the latest cafe recommendations
                </p>
              </>
            ) : (
              <>
                <h3 className="text-lg font-semibold text-foreground mb-2 font-bubble">No spots found</h3>
                <p className="text-sm text-muted-foreground leading-relaxed">
                  {searchQuery || selectedTags.size > 0
                    ? "Try adjusting your filters or search terms"
                    : "Move the map around San Francisco to discover new places"
                  }
                </p>
              </>
            )}
          </div>
        ) : (
          <div className="space-y-2 sm:space-y-3">
            {filteredLocations.map((location) => (
              <LocationCard
                key={location.id}
                location={location}
                isSelected={selectedLocation?.id === location.id}
                onViewMore={onViewMore}
                onClick={() => onLocationSelect(location)}
              />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
