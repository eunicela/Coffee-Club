import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ExternalLink, Coffee, Wifi, Plug, Armchair, Sun, Music, Trees, Sparkles, Sunrise, Moon, Calendar, Eye } from "lucide-react";
import type { Location } from "@/lib/types";

const TAG_CONFIG = [
  { key: "hasWifi" as const, label: "Wifi", icon: Wifi },
  { key: "hasSockets" as const, label: "Sockets", icon: Plug },
  { key: "hasTablesSeats" as const, label: "Tables & Seats", icon: Armchair },
  { key: "hasOutdoorSeating" as const, label: "Outdoor Seating", icon: Sun },
  { key: "hasMusic" as const, label: "Music", icon: Music },
  { key: "hasAesthetic" as const, label: "Aesthetic", icon: Sparkles },
  { key: "hasSocial" as const, label: "Social", icon: Coffee },
  { key: "hasWork" as const, label: "Work", icon: Armchair },
  { key: "hasReading" as const, label: "Reading", icon: Coffee },
  { key: "hasEarlyBird" as const, label: "Early Bird", icon: Sunrise },
  { key: "hasLateNight" as const, label: "Closes Late", icon: Moon },
  { key: "hasWeekendHours" as const, label: "Weekend Hours", icon: Calendar },
];

interface LocationCardProps {
  location: Location;
  isSelected: boolean;
  onClick: () => void;
  onViewMore: (location: Location) => void;
}

export function LocationCard({ location, isSelected, onClick, onViewMore }: LocationCardProps) {
  const formatLastVisited = (lastVisited: string | null | undefined) => {
    if (!lastVisited) return "Never visited";
    
    const date = new Date(lastVisited);
    const now = new Date();
    const diffTime = Math.abs(now.getTime() - date.getTime());
    const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
    
    if (diffDays === 1) return "1 day ago";
    if (diffDays < 7) return `${diffDays} days ago`;
    if (diffDays < 30) return `${Math.ceil(diffDays / 7)} weeks ago`;
    return `${Math.ceil(diffDays / 30)} months ago`;
  };

  const handleViewMore = (e: React.MouseEvent) => {
    e.stopPropagation();
    onViewMore(location);
  };

  const activeTags = TAG_CONFIG.filter(tag => location[tag.key]);

  return (
    <div
      data-location-id={location.id}
      className={`hand-drawn-card p-3 sm:p-4 cursor-pointer transition-all duration-200 border-2 touch-manipulation ${
        isSelected 
          ? 'bg-primary ring-2 ring-foreground/80 border-foreground/60 shadow-lg scale-[1.02]' 
          : 'bg-primary border-primary/30 hover:bg-primary/90 hover:border-primary/50 active:bg-primary/80'
      }`}
      onClick={onClick}
    >
      <div className="flex gap-4">
        {location.photo ? (
          <img
            src={location.photo}
            alt={location.name}
            className="w-12 h-12 object-cover flex-shrink-0 hand-drawn-border"
            onError={(e) => {
              e.currentTarget.style.display = 'none';
            }}
          />
        ) : (
          <div className="w-12 h-12 hand-drawn-border bg-white/15 flex items-center justify-center flex-shrink-0">
            <Coffee className="w-5 h-5 text-white/80" />
          </div>
        )}
        
        <div className="flex-1 min-w-0">
          <h3 className="font-semibold text-white text-sm leading-tight truncate pr-2 mb-1.5 font-bubble">
            {location.name}
          </h3>
          
          {activeTags.length > 0 && (
            <div className="flex items-center gap-1.5 flex-wrap mb-2.5">
              {activeTags.map(tag => {
                const Icon = tag.icon;
                return (
                  <Badge
                    key={tag.key}
                    variant="outline"
                    className="text-[10px] px-1.5 py-0.5 h-auto bg-white/20 text-white/90 border-white/20"
                  >
                    <Icon className="w-3 h-3 mr-0.5" />
                    {tag.label}
                  </Badge>
                );
              })}
            </div>
          )}
          
          <div className="flex items-center justify-end">
            <Button
              variant="ghost"
              size="sm"
              onClick={handleViewMore}
              className="h-6 px-2 text-xs text-white/85 hover:bg-white/15 hover:text-white touch-manipulation hand-drawn-button"
            >
              View More
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}
