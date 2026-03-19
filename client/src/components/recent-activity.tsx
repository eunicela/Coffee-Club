import { useQuery } from "@tanstack/react-query";
import { X, StickyNote, Camera, MapPin, Clock } from "lucide-react";
import { Button } from "@/components/ui/button";

interface ActivityItem {
  activityType: "note" | "photo" | "pin";
  id: number;
  message: string;
  authorName: string | null;
  imageUrl: string | null;
  createdAt: string;
  locationId?: number;
  locationName?: string;
  placeName?: string;
  color?: string;
}

function timeAgo(dateStr: string): string {
  const now = new Date();
  const date = new Date(dateStr);
  const diffMs = now.getTime() - date.getTime();
  const diffMins = Math.floor(diffMs / 60000);
  if (diffMins < 1) return "just now";
  if (diffMins < 60) return `${diffMins}m ago`;
  const diffHours = Math.floor(diffMins / 60);
  if (diffHours < 24) return `${diffHours}h ago`;
  const diffDays = Math.floor(diffHours / 24);
  if (diffDays < 7) return `${diffDays}d ago`;
  const diffWeeks = Math.floor(diffDays / 7);
  if (diffWeeks < 4) return `${diffWeeks}w ago`;
  return date.toLocaleDateString();
}

function ActivityIcon({ type }: { type: "note" | "photo" | "pin" }) {
  if (type === "photo") return <Camera className="w-3.5 h-3.5" />;
  if (type === "pin") return <MapPin className="w-3.5 h-3.5" />;
  return <StickyNote className="w-3.5 h-3.5" />;
}

function activityLabel(type: "note" | "photo" | "pin") {
  if (type === "photo") return "added a photo";
  if (type === "pin") return "recommended a spot";
  return "left a note";
}

export function RecentActivity({
  onClose,
  onLocationClick,
}: {
  onClose: () => void;
  onLocationClick?: (locationId: number) => void;
}) {
  const { data: activities, isLoading, isError } = useQuery<ActivityItem[]>({
    queryKey: ["/api/recent-activity"],
  });

  return (
    <>
      <div
        className="fixed inset-0 bg-black/50 z-[1050]"
        onClick={onClose}
      />
      <div className="fixed inset-0 z-[1060] flex items-center justify-center p-4 sm:p-6 pointer-events-none">
        <div
          className="bg-[#f5f0e8] paper-texture hand-drawn-card shadow-2xl max-w-md w-full pointer-events-auto max-h-[80vh] flex flex-col"
          style={{
            transform: "rotate(0.3deg)",
            boxShadow: "4px 6px 20px rgba(0,0,0,0.15), 0 0 0 1px rgba(0,0,0,0.05)",
          }}
          onClick={(e) => e.stopPropagation()}
        >
          <div className="p-6 pb-3 flex justify-between items-center border-b border-gray-300/60">
            <h3 className="text-lg text-gray-800 font-bubble">Recent Activity</h3>
            <Button
              variant="ghost"
              size="sm"
              onClick={onClose}
              className="h-7 w-7 p-0 text-gray-500 hover:text-gray-800"
            >
              <X className="w-4 h-4" />
            </Button>
          </div>

          <div className="overflow-y-auto flex-1 p-4">
            {isError ? (
              <div className="text-center py-8 text-gray-500" style={{ fontFamily: "'Courier New', Courier, monospace" }}>
                <p className="text-sm text-red-500">Failed to load activity</p>
                <p className="text-xs mt-1 opacity-70">Please try again later</p>
              </div>
            ) : isLoading ? (
              <div className="space-y-3">
                {[...Array(5)].map((_, i) => (
                  <div key={i} className="animate-pulse flex gap-3">
                    <div className="w-8 h-8 bg-gray-300/50 rounded-full shrink-0" />
                    <div className="flex-1 space-y-2">
                      <div className="h-3 bg-gray-300/50 rounded w-3/4" />
                      <div className="h-3 bg-gray-300/50 rounded w-1/2" />
                    </div>
                  </div>
                ))}
              </div>
            ) : !activities || activities.length === 0 ? (
              <div className="text-center py-8 text-gray-500" style={{ fontFamily: "'Courier New', Courier, monospace" }}>
                <Clock className="w-8 h-8 mx-auto mb-3 opacity-40" />
                <p className="text-sm">No activity yet</p>
                <p className="text-xs mt-1 opacity-70">Notes, photos, and recommendations will show up here</p>
              </div>
            ) : (
              <div className="space-y-1">
                {activities.map((item) => (
                  <button
                    key={`${item.activityType}-${item.id}`}
                    className="w-full text-left p-3 rounded-lg hover:bg-white/40 transition-colors duration-150 group"
                    onClick={() => {
                      if ((item.activityType === "note" || item.activityType === "photo") && item.locationId && onLocationClick) {
                        onLocationClick(item.locationId);
                        onClose();
                      }
                    }}
                  >
                    <div className="flex gap-3 items-start">
                      <div
                        className="w-8 h-8 rounded-full flex items-center justify-center shrink-0 mt-0.5"
                        style={{
                          backgroundColor:
                            item.activityType === "pin"
                              ? "#fee2e2"
                              : item.activityType === "photo"
                                ? "#e0e7ff"
                                : item.color
                                  ? `${item.color}88`
                                  : "#fef9c3",
                          color:
                            item.activityType === "pin"
                              ? "#991b1b"
                              : item.activityType === "photo"
                                ? "#3730a3"
                                : "#92400e",
                        }}
                      >
                        <ActivityIcon type={item.activityType} />
                      </div>

                      <div className="flex-1 min-w-0">
                        <p className="text-sm text-gray-800 leading-snug">
                          <span className="font-medium">{item.authorName || "Someone"}</span>
                          {" "}
                          <span className="text-gray-500">{activityLabel(item.activityType)}</span>
                        </p>

                        {item.activityType === "pin" && item.placeName ? (
                          <p className="text-xs text-gray-600 mt-0.5 truncate" style={{ fontFamily: "'Courier New', Courier, monospace" }}>
                            📍 {item.placeName}
                          </p>
                        ) : item.locationName ? (
                          <p className="text-xs text-gray-600 mt-0.5 truncate group-hover:text-gray-800 transition-colors" style={{ fontFamily: "'Courier New', Courier, monospace" }}>
                            at {item.locationName}
                          </p>
                        ) : null}

                        {item.message && item.activityType !== "pin" && (
                          <p className="text-xs text-gray-500 mt-1 line-clamp-2 leading-relaxed" style={{ fontFamily: "'Courier New', Courier, monospace" }}>
                            "{item.message}"
                          </p>
                        )}
                        {item.activityType === "pin" && item.message && (
                          <p className="text-xs text-gray-500 mt-1 line-clamp-2 leading-relaxed" style={{ fontFamily: "'Courier New', Courier, monospace" }}>
                            "{item.message}"
                          </p>
                        )}

                        <p className="text-[10px] text-gray-400 mt-1">{timeAgo(item.createdAt)}</p>
                      </div>

                      {item.imageUrl && (
                        <img
                          src={item.imageUrl}
                          alt=""
                          className="w-10 h-10 rounded object-cover shrink-0 border border-gray-200"
                        />
                      )}
                    </div>
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </>
  );
}
