import { useState } from "react";
import { X, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import type { CommunityPin } from "@/lib/types";

const TAG_OPTIONS = [
  { key: "wifi", label: "Wifi" },
  { key: "sockets", label: "Sockets" },
  { key: "tablesSeats", label: "Tables & Seats" },
  { key: "outdoorSeating", label: "Outdoor Seating" },
  { key: "music", label: "Music" },
  { key: "aesthetic", label: "Aesthetic" },
  { key: "social", label: "Social" },
  { key: "work", label: "Work" },
  { key: "reading", label: "Reading" },
  { key: "earlyBird", label: "Early Bird" },
  { key: "lateNight", label: "Closes Late" },
  { key: "weekendHours", label: "Weekend Hours" },
];

interface PromotePinModalProps {
  pin: CommunityPin;
  onClose: () => void;
  onSubmit: (data: PromotePinData) => void;
  isPending: boolean;
}

export interface PromotePinData {
  pinId: number;
  name: string;
  address: string;
  description: string;
  type: string;
  tags: Record<string, boolean>;
}

export function PromotePinModal({ pin, onClose, onSubmit, isPending }: PromotePinModalProps) {
  const [name, setName] = useState(pin.placeName);
  const [address, setAddress] = useState(pin.address);
  const [description, setDescription] = useState("");
  const [tags, setTags] = useState<Record<string, boolean>>({});

  const handleSubmit = () => {
    if (!name.trim() || !address.trim()) return;
    onSubmit({
      pinId: pin.id,
      name: name.trim(),
      address: address.trim(),
      description: description.trim(),
      type: "Cafe",
      tags,
    });
  };

  const toggleTag = (key: string) => {
    setTags(prev => ({ ...prev, [key]: !prev[key] }));
  };

  return (
    <>
      <div
        className="fixed inset-0 bg-black/50 z-[1050]"
        onClick={onClose}
      />
      <div className="fixed top-1/2 left-1/2 transform -translate-x-1/2 -translate-y-1/2 z-[1060] bg-background paper-texture border border-border hand-drawn-card p-6 max-w-md w-[90vw] shadow-xl max-h-[85vh] overflow-y-auto">
        <div className="flex items-center justify-between mb-4">
          <h3 className="font-semibold text-foreground text-lg font-bubble">
            Promote to Real Pin
          </h3>
          <Button
            variant="ghost"
            size="sm"
            onClick={onClose}
            className="h-6 w-6 p-0"
          >
            <X className="w-3 h-3" />
          </Button>
        </div>

        {pin.authorName && (
          <div className="mb-4 px-3 py-2 bg-blue-50 border border-blue-200 rounded-lg text-xs text-blue-700">
            Originally recommended by <span className="font-semibold">{pin.authorName}</span>
          </div>
        )}

        <div className="space-y-4">
          <div>
            <label className="text-xs font-medium text-muted-foreground mb-1 block">Name</label>
            <Input
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Place name"
            />
          </div>

          <div>
            <label className="text-xs font-medium text-muted-foreground mb-1 block">Address</label>
            <Input
              value={address}
              onChange={(e) => setAddress(e.target.value)}
              placeholder="Full address"
            />
          </div>

          <div>
            <label className="text-xs font-medium text-muted-foreground mb-1 block">Description</label>
            <Textarea
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="What makes this place special?"
              rows={3}
            />
          </div>

          <div>
            <label className="text-xs font-medium text-muted-foreground mb-2 block">Features & Vibes</label>
            <div className="flex flex-wrap gap-1.5">
              {TAG_OPTIONS.map((tag) => (
                <button
                  key={tag.key}
                  onClick={() => toggleTag(tag.key)}
                  className={`px-2 py-1 rounded-full text-xs font-medium transition-colors ${
                    tags[tag.key]
                      ? "bg-primary text-primary-foreground"
                      : "bg-muted text-muted-foreground hover:bg-muted/80"
                  }`}
                >
                  {tag.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="flex gap-2 mt-6 pt-4 border-t border-border">
          <Button
            variant="outline"
            onClick={onClose}
            className="flex-1"
            disabled={isPending}
          >
            Cancel
          </Button>
          <Button
            onClick={handleSubmit}
            className="flex-1"
            disabled={isPending || !name.trim() || !address.trim() }
          >
            {isPending ? (
              <>
                <Loader2 className="w-3 h-3 mr-1 animate-spin" />
                Creating...
              </>
            ) : (
              "Create & Promote"
            )}
          </Button>
        </div>
      </div>
    </>
  );
}
