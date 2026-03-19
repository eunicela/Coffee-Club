import { useState, useRef, useCallback, useEffect } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { queryClient, apiRequest } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { X, ChevronLeft, ChevronRight, Wifi, Plug, Armchair, Sun, Music, Sparkles, Coffee, Sunrise, Moon, Calendar, MapPin, Plus, ImagePlus, Check, Trash2 } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import type { Location } from "@/lib/types";
import type { PostitNote } from "@/lib/types";
import stampImage from "@assets/d35500379486d63ff3d4796ee3037494_1772353133235.jpg";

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

const TYPEWRITER_FONT = "'Courier New', Courier, monospace";

const POSTIT_COLORS = [
  "#FFF9C4",
  "#FFE0B2",
  "#F8BBD0",
  "#C8E6C9",
  "#BBDEFB",
  "#E1BEE7",
];

const NOTE_SIZE = 144;
const MAX_MESSAGE_LENGTH = 120;

const NOTE_ROTATIONS = [-3, 2, -1, 3, -2, 1];

interface PostcardModalProps {
  location: Location;
  onClose: () => void;
  isDevelopment?: boolean;
}

export function PostcardModal({ location, onClose, isDevelopment = false }: PostcardModalProps) {
  const { toast } = useToast();
  const postcardImgs = location.postcardImages?.length ? location.postcardImages : location.postcardImage ? [location.postcardImage] : [];
  const galleryImages = postcardImgs;
  const [currentPhotoIndex, setCurrentPhotoIndex] = useState(0);

  const [showForm, setShowForm] = useState(false);
  const [creationType, setCreationType] = useState<"note" | "photo">("note");
  const [message, setMessage] = useState("");
  const [authorName, setAuthorName] = useState("");
  const [selectedColor, setSelectedColor] = useState(POSTIT_COLORS[0]);
  const [selectedImage, setSelectedImage] = useState<File | null>(null);
  const [imagePreview, setImagePreview] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [placingNote, setPlacingNote] = useState(false);
  const [draftPosition, setDraftPosition] = useState({ x: 500, y: 100 });
  const [isDraggingNote, setIsDraggingNote] = useState(false);
  const dragOffsetRef = useRef({ x: 0, y: 0 });

  const POSTCARD_WIDTH = 560;
  const POSTCARD_HEIGHT = Math.round(POSTCARD_WIDTH * 2 / 3);
  const POSTCARD_LEFT = 60;
  const POSTCARD_TOP = 60;
  const viewportRef = useRef<HTMLDivElement>(null);

  const { data: notes = [], isLoading } = useQuery<PostitNote[]>({
    queryKey: ["/api/postit-notes", location.id],
    queryFn: async () => {
      const res = await fetch(`/api/postit-notes/${location.id}`);
      if (!res.ok) throw new Error("Failed to fetch notes");
      return res.json();
    },
  });

  const createMutation = useMutation({
    mutationFn: async (formData: FormData) => {
      const res = await fetch("/api/postit-notes", {
        method: "POST",
        body: formData,
      });
      if (!res.ok) throw new Error("Failed to create note");
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/postit-notes", location.id] });
      queryClient.invalidateQueries({ queryKey: ["/api/recent-activity"] });
      resetForm();
      toast({ title: "Note pinned!", description: "Your post-it note has been placed on the board." });
    },
    onError: (error: Error) => {
      toast({ title: "Error", description: error.message || "Failed to add note.", variant: "destructive" });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: async (noteId: number) => {
      const res = await apiRequest("DELETE", `/api/postit-notes/${noteId}`);
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/postit-notes", location.id] });
      queryClient.invalidateQueries({ queryKey: ["/api/recent-activity"] });
      toast({ title: "Deleted", description: "Item removed from the board." });
    },
  });

  const nextPhoto = (e: React.MouseEvent) => {
    e.stopPropagation();
    setCurrentPhotoIndex((prev) => (prev + 1) % galleryImages.length);
  };

  const prevPhoto = (e: React.MouseEvent) => {
    e.stopPropagation();
    setCurrentPhotoIndex((prev) => (prev - 1 + galleryImages.length) % galleryImages.length);
  };

  const formatDate = (dateStr: string | null | undefined) => {
    if (!dateStr) return null;
    const date = new Date(dateStr);
    return date.toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric" });
  };

  const formatNoteDate = (dateStr: string) => {
    const date = new Date(dateStr);
    return date.toLocaleDateString("en-US", { month: "short", day: "numeric" });
  };

  const handleDirections = () => {
    const mapsUrl = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(location.address)}`;
    window.open(mapsUrl, "_blank");
  };

  const resetForm = () => {
    setMessage("");
    setAuthorName("");
    setSelectedImage(null);
    setImagePreview(null);
    setShowForm(false);
    setPlacingNote(false);
    setCreationType("note");
  };

  const handleImageSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      if (file.size > 10 * 1024 * 1024) {
        alert("Image must be under 10MB");
        return;
      }
      setSelectedImage(file);
      const reader = new FileReader();
      reader.onload = () => setImagePreview(reader.result as string);
      reader.readAsDataURL(file);
    }
  };

  const handleStartPlacing = () => {
    if (creationType === "note" && !message.trim()) return;
    if (creationType === "photo" && !selectedImage) return;
    setShowForm(false);
    setPlacingNote(true);
    setDraftPosition({ x: 500, y: 100 });
  };

  const handleConfirmPlacement = () => {
    const formData = new FormData();
    formData.append("locationId", String(location.id));
    formData.append("type", creationType);
    formData.append("message", creationType === "photo" ? (message.trim() || "") : message.trim());
    formData.append("color", creationType === "photo" ? "#FFFFFF" : selectedColor);
    formData.append("positionX", String(draftPosition.x));
    formData.append("positionY", String(draftPosition.y));
    if (authorName.trim()) formData.append("authorName", authorName.trim());
    if (selectedImage) formData.append("image", selectedImage);
    createMutation.mutate(formData);
  };

  const handleNotePointerDown = useCallback((e: React.PointerEvent) => {
    e.stopPropagation();
    e.preventDefault();
    setIsDraggingNote(true);
    const noteEl = e.currentTarget as HTMLElement;
    const rect = noteEl.getBoundingClientRect();
    dragOffsetRef.current = {
      x: e.clientX - rect.left,
      y: e.clientY - rect.top,
    };
    noteEl.setPointerCapture(e.pointerId);
  }, []);

  const handleNotePointerMove = useCallback((e: React.PointerEvent) => {
    if (!isDraggingNote || !viewportRef.current) return;
    e.preventDefault();
    const innerContainer = viewportRef.current.querySelector("[data-postcard]")?.parentElement;
    if (!innerContainer) return;
    const containerRect = innerContainer.getBoundingClientRect();
    const newX = Math.max(0, e.clientX - containerRect.left - dragOffsetRef.current.x);
    const newY = Math.max(0, e.clientY - containerRect.top - dragOffsetRef.current.y);
    setDraftPosition({ x: newX, y: newY });
  }, [isDraggingNote]);

  const handleNotePointerUp = useCallback((e: React.PointerEvent) => {
    setIsDraggingNote(false);
    (e.currentTarget as HTMLElement).releasePointerCapture(e.pointerId);
  }, []);

  const handleCanvasPointerDown = useCallback((_e: React.PointerEvent) => {
  }, []);

  const handleCanvasPointerMove = useCallback((_e: React.PointerEvent) => {
  }, []);

  const handleCanvasPointerUp = useCallback((_e: React.PointerEvent) => {
  }, []);

  const displayNotes = location.notes || "";
  const formattedDate = formatDate(location.lastVisited);
  const activeTags = TAG_CONFIG.filter(tag => location[tag.key]);
  const getNoteRotation = (index: number) => NOTE_ROTATIONS[index % NOTE_ROTATIONS.length];

  const communityNote = notes.find(n => n.color === "#E8F5E9");
  const regularNotes = notes.filter(n => n.color !== "#E8F5E9");

  return (
    <>
      <div
        ref={viewportRef}
        className="fixed inset-0 z-[1050]"
        style={{
          cursor: "default",
          background: "radial-gradient(circle, rgba(0,0,0,0.06) 1px, transparent 1px)",
          backgroundSize: "20px 20px",
          backgroundColor: "#f5f3ee",
          overflow: "hidden",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
        }}
        onPointerDown={handleCanvasPointerDown}
        onPointerMove={handleCanvasPointerMove}
        onPointerUp={handleCanvasPointerUp}
      >
        <div
          style={{
            position: "relative",
            width: `${POSTCARD_WIDTH + 400}px`,
            height: `${POSTCARD_HEIGHT + 400}px`,
          }}
        >
          {/* Postcard pinned on the canvas */}
          <div
            data-postcard
            className="absolute"
            style={{
              left: "50%",
              top: "50%",
              transform: `translate(-50%, -50%) rotate(-1deg)`,
              zIndex: 10,
            }}
          >
            <div
              className="bg-white shadow-2xl overflow-hidden relative"
              style={{
                borderRadius: "10px",
                boxShadow: "4px 6px 24px rgba(0,0,0,0.15), 0 0 0 1px rgba(0,0,0,0.04)",
                width: `${POSTCARD_WIDTH}px`,
                height: `${POSTCARD_HEIGHT}px`,
                maxWidth: "90vw",
              }}
            >
              <div className="flex flex-col sm:flex-row h-full">
                <div className="sm:w-[55%] p-4 sm:p-5 flex flex-col"
                  style={{
                    backgroundImage: "repeating-linear-gradient(transparent, transparent 22px, #e8e4dc 22px, #e8e4dc 23px)",
                    backgroundPosition: "0 14px",
                  }}
                >
                  <div className="mb-2">
                    <h3 className="text-black font-semibold text-base leading-tight" style={{ fontFamily: TYPEWRITER_FONT }}>
                      {location.name}
                    </h3>
                    {formattedDate && (
                      <span className="text-black/50 text-[10px]" style={{ fontFamily: TYPEWRITER_FONT }}>
                        {formattedDate}
                      </span>
                    )}
                  </div>

                  <div className="flex-1 min-h-0 mb-2">
                    {displayNotes ? (
                      <p
                        className="text-black leading-[23px] whitespace-pre-wrap"
                        style={{ fontFamily: TYPEWRITER_FONT, fontSize: "12px" }}
                      >
                        {displayNotes}
                      </p>
                    ) : (
                      <p
                        className="text-gray-400 leading-[23px] italic whitespace-pre-wrap"
                        style={{ fontFamily: TYPEWRITER_FONT, fontSize: "11px" }}
                      >
                        No notes
                      </p>
                    )}
                  </div>

                  {galleryImages.length > 0 && (
                    <div
                      className="relative rounded-md overflow-hidden border border-gray-100 mt-auto"
                      style={{
                        transform: "rotate(-2deg)",
                        boxShadow: "2px 3px 8px rgba(0,0,0,0.1)",
                        maxWidth: "180px",
                      }}
                    >
                      <img
                        src={galleryImages[currentPhotoIndex]}
                        alt={`${location.name} photo ${currentPhotoIndex + 1}`}
                        className="w-full aspect-[4/3] object-cover"
                        onError={(e) => { e.currentTarget.style.display = "none"; }}
                      />
                      {galleryImages.length > 1 && (
                        <>
                          <button
                            onClick={prevPhoto}
                            className="absolute left-0.5 top-1/2 -translate-y-1/2 w-4 h-4 rounded-full bg-black/20 flex items-center justify-center hover:bg-black/40 transition-colors"
                          >
                            <ChevronLeft className="w-2.5 h-2.5 text-white" />
                          </button>
                          <button
                            onClick={nextPhoto}
                            className="absolute right-0.5 top-1/2 -translate-y-1/2 w-4 h-4 rounded-full bg-black/20 flex items-center justify-center hover:bg-black/40 transition-colors"
                          >
                            <ChevronRight className="w-2.5 h-2.5 text-white" />
                          </button>
                          <div className="absolute bottom-0.5 left-1/2 -translate-x-1/2 flex gap-0.5">
                            {galleryImages.map((_, i) => (
                              <div
                                key={i}
                                className={`w-1 h-1 rounded-full transition-colors ${
                                  i === currentPhotoIndex ? "bg-white" : "bg-white/50"
                                }`}
                              />
                            ))}
                          </div>
                        </>
                      )}
                    </div>
                  )}
                </div>

                <div className="hidden sm:block w-px relative">
                  <div className="absolute inset-0" style={{
                    backgroundImage: "repeating-linear-gradient(0deg, transparent, transparent 4px, #e5e5e5 4px, #e5e5e5 5px)",
                    backgroundSize: "1px 9px",
                  }} />
                </div>

                <div className="sm:flex-1 p-4 sm:p-5 flex flex-col relative">
                  <div className="flex justify-end mb-3">
                    <img
                      src={stampImage}
                      alt="San Francisco stamp"
                      className="w-24 h-auto opacity-90"
                    />
                  </div>

                  <div className="flex-1 flex flex-col justify-center">
                    <div>
                      <p className="text-black text-[10px]" style={{ fontFamily: TYPEWRITER_FONT }}>
                        {location.address}
                      </p>
                      <button
                        onClick={handleDirections}
                        className="mt-1 text-[9px] text-blue-500 hover:text-blue-700 transition-colors flex items-center gap-0.5"
                        style={{ fontFamily: TYPEWRITER_FONT }}
                      >
                        <MapPin className="w-2 h-2" />
                        Open in Google Maps
                      </button>
                    </div>
                  </div>

                  {activeTags.length > 0 && (
                    <div className="flex items-center gap-1 flex-wrap mt-2 pt-2 border-t border-gray-200/60">
                      {activeTags.map(tag => {
                        const Icon = tag.icon;
                        return (
                          <Badge
                            key={tag.key}
                            variant="secondary"
                            className="text-[8px] px-1 py-0 bg-gray-100 text-black/70 border-0 font-normal"
                            style={{ fontFamily: TYPEWRITER_FONT }}
                          >
                            <Icon className="w-2 h-2 mr-0.5" />
                            {tag.label}
                          </Badge>
                        );
                      })}
                    </div>
                  )}
                </div>
              </div>
            </div>

            {communityNote && (
              <div
                className="absolute select-none group"
                style={{
                  right: -100,
                  top: -80,
                  minWidth: 220,
                  width: 220,
                  zIndex: 50,
                  transform: "rotate(3deg)",
                }}
              >
                {isDevelopment && (
                  <button
                    onClick={(e) => { e.stopPropagation(); deleteMutation.mutate(communityNote.id); }}
                    className="absolute -top-1 -right-1 w-4 h-4 bg-red-500/80 text-white rounded-full flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity z-10"
                  >
                    <Trash2 className="w-2.5 h-2.5" />
                  </button>
                )}
                <div
                  className="bg-white overflow-hidden"
                  style={{
                    borderRadius: "6px",
                    boxShadow: "2px 3px 12px rgba(0,0,0,0.12), 0 0 0 1px rgba(0,0,0,0.04)",
                  }}
                >
                  <div className="px-3 py-2 border-b flex items-center gap-1.5" style={{ backgroundColor: "hsl(230, 100%, 96%)", borderColor: "hsl(230, 100%, 88%)" }}>
                    <MapPin className="w-3 h-3 flex-shrink-0" style={{ color: "hsl(230, 100%, 40%)" }} />
                    <span className="text-[10px] font-semibold truncate" style={{ fontFamily: TYPEWRITER_FONT, color: "hsl(230, 100%, 35%)" }}>
                      Recommendation
                    </span>
                  </div>
                  <div className="p-3">
                    <p
                      className="text-[10px] text-black/70 leading-snug break-words"
                      style={{ fontFamily: TYPEWRITER_FONT }}
                    >
                      "{communityNote.message.replace(/^Originally recommended by [^:]+: "/, '').replace(/"$/, '')}"
                    </p>
                    <div className="flex items-center justify-between mt-2 pt-2 border-t border-gray-100">
                      <span className="text-[8px] text-black/40 truncate" style={{ fontFamily: TYPEWRITER_FONT }}>
                        — {communityNote.authorName || "Anonymous"}
                      </span>
                      <span className="text-[8px] text-black/25 flex-shrink-0" style={{ fontFamily: TYPEWRITER_FONT }}>
                        {formatNoteDate(communityNote.createdAt)}
                      </span>
                    </div>
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Post-it notes and photos on the canvas */}
          {regularNotes.map((note, i) => (
            note.type === "photo" ? (
              <div
                key={note.id}
                data-note
                className="absolute select-none overflow-hidden group"
                style={{
                  left: note.positionX,
                  top: note.positionY,
                  width: NOTE_SIZE,
                  backgroundColor: "#FFFFFF",
                  boxShadow: "2px 3px 10px rgba(0,0,0,0.15)",
                  transform: `rotate(${getNoteRotation(i)}deg)`,
                  zIndex: i + 2,
                  padding: "6px 6px 8px 6px",
                }}
              >
                {isDevelopment && (
                  <button
                    onClick={(e) => { e.stopPropagation(); deleteMutation.mutate(note.id); }}
                    className="absolute top-1 right-1 w-4 h-4 bg-red-500/80 text-white rounded-full flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity z-10"
                  >
                    <Trash2 className="w-2.5 h-2.5" />
                  </button>
                )}
                {note.imageUrl && (
                  <img
                    src={note.imageUrl}
                    alt="Photo"
                    className="w-full aspect-square object-cover rounded-[2px]"
                  />
                )}
                {note.message && (
                  <p
                    className="text-[8px] text-black/60 text-center mt-1 leading-tight break-words"
                    style={{ fontFamily: TYPEWRITER_FONT }}
                  >
                    {note.message}
                  </p>
                )}
                <div className="flex items-center justify-between mt-0.5">
                  <span className="text-[7px] text-black/30 truncate" style={{ fontFamily: TYPEWRITER_FONT }}>
                    {note.authorName || "Anonymous"}
                  </span>
                  <span className="text-[7px] text-black/25 flex-shrink-0" style={{ fontFamily: TYPEWRITER_FONT }}>
                    {formatNoteDate(note.createdAt)}
                  </span>
                </div>
              </div>
            ) : (
              <div
                key={note.id}
                data-note
                className="absolute p-3 rounded-sm shadow-md select-none overflow-hidden group"
                style={{
                  left: note.positionX,
                  top: note.positionY,
                  width: NOTE_SIZE,
                  height: NOTE_SIZE,
                  backgroundColor: note.color,
                  boxShadow: "2px 3px 8px rgba(0,0,0,0.12)",
                  transform: `rotate(${getNoteRotation(i)}deg)`,
                  zIndex: i + 2,
                }}
              >
                {isDevelopment && (
                  <button
                    onClick={(e) => { e.stopPropagation(); deleteMutation.mutate(note.id); }}
                    className="absolute top-1 right-1 w-4 h-4 bg-red-500/80 text-white rounded-full flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity z-10"
                  >
                    <Trash2 className="w-2.5 h-2.5" />
                  </button>
                )}
                <div className="flex flex-col h-full">
                  <p
                    className="text-[10px] text-black/80 leading-snug break-words flex-1 overflow-hidden"
                    style={{ fontFamily: TYPEWRITER_FONT }}
                  >
                    {note.message}
                  </p>
                  <div className="flex items-center justify-between flex-shrink-0 mt-1">
                    <span className="text-[8px] text-black/40 truncate" style={{ fontFamily: TYPEWRITER_FONT }}>
                      - {note.authorName || "Anonymous"}
                    </span>
                    <span className="text-[8px] text-black/30 ml-auto flex-shrink-0" style={{ fontFamily: TYPEWRITER_FONT }}>
                      {formatNoteDate(note.createdAt)}
                    </span>
                  </div>
                </div>
              </div>
            )
          ))}

          {/* Draft note being placed */}
          {placingNote && creationType === "note" && (
            <div
              data-note
              className="absolute p-3 rounded-sm shadow-lg select-none overflow-hidden"
              style={{
                left: draftPosition.x,
                top: draftPosition.y,
                width: NOTE_SIZE,
                height: NOTE_SIZE,
                backgroundColor: selectedColor,
                boxShadow: "3px 4px 12px rgba(0,0,0,0.2)",
                transform: "rotate(-1deg) scale(1.05)",
                zIndex: 100,
                cursor: isDraggingNote ? "grabbing" : "grab",
                outline: "2px dashed rgba(0,0,0,0.2)",
                outlineOffset: "3px",
                touchAction: "none",
              }}
              onPointerDown={handleNotePointerDown}
              onPointerMove={handleNotePointerMove}
              onPointerUp={handleNotePointerUp}
            >
              <div className="flex flex-col h-full">
                <p
                  className="text-[10px] text-black/80 leading-snug break-words flex-1 overflow-hidden"
                  style={{ fontFamily: TYPEWRITER_FONT }}
                >
                  {message}
                </p>
                {authorName && (
                  <span className="text-[8px] text-black/40 block mt-1 flex-shrink-0" style={{ fontFamily: TYPEWRITER_FONT }}>
                    - {authorName}
                  </span>
                )}
              </div>
            </div>
          )}

          {/* Draft photo being placed */}
          {placingNote && creationType === "photo" && (
            <div
              data-note
              className="absolute select-none overflow-hidden"
              style={{
                left: draftPosition.x,
                top: draftPosition.y,
                width: NOTE_SIZE,
                backgroundColor: "#FFFFFF",
                boxShadow: "3px 4px 12px rgba(0,0,0,0.2)",
                transform: "rotate(1deg) scale(1.05)",
                zIndex: 100,
                cursor: isDraggingNote ? "grabbing" : "grab",
                outline: "2px dashed rgba(0,0,0,0.2)",
                outlineOffset: "3px",
                touchAction: "none",
                padding: "6px 6px 8px 6px",
              }}
              onPointerDown={handleNotePointerDown}
              onPointerMove={handleNotePointerMove}
              onPointerUp={handleNotePointerUp}
            >
              {imagePreview && (
                <img
                  src={imagePreview}
                  alt="Preview"
                  className="w-full aspect-square object-cover rounded-[2px]"
                />
              )}
              {message && (
                <p
                  className="text-[8px] text-black/60 text-center mt-1 leading-tight break-words"
                  style={{ fontFamily: TYPEWRITER_FONT }}
                >
                  {message}
                </p>
              )}
              {authorName && (
                <span className="text-[7px] text-black/30 block mt-0.5" style={{ fontFamily: TYPEWRITER_FONT }}>
                  {authorName}
                </span>
              )}
            </div>
          )}

        </div>

        {/* Floating toolbar - top right */}
        <div data-toolbar className="fixed top-4 right-4 z-[1060] flex items-center gap-2">
          {placingNote && (
            <>
              <Button
                size="sm"
                variant="outline"
                onClick={resetForm}
                className="h-8 px-3 text-xs bg-white/90 backdrop-blur-sm shadow-md"
              >
                <X className="w-3 h-3 mr-1" />
                Cancel
              </Button>
              <Button
                size="sm"
                onClick={handleConfirmPlacement}
                disabled={createMutation.isPending}
                className="h-8 px-3 text-xs bg-black text-white hover:bg-black/80 shadow-md"
              >
                <Check className="w-3 h-3 mr-1" />
                {createMutation.isPending ? "Pinning..." : "Pin it here"}
              </Button>
            </>
          )}
          {!placingNote && (
            <>
              <Button
                size="sm"
                variant="outline"
                onClick={() => {
                  setCreationType("note");
                  setShowForm(showForm && creationType === "note" ? false : true);
                  setSelectedImage(null);
                  setImagePreview(null);
                }}
                className="h-8 px-3 text-xs bg-white/90 backdrop-blur-sm shadow-md"
              >
                <Plus className="w-3 h-3 mr-1" />
                Add Note
              </Button>
              <Button
                size="sm"
                variant="outline"
                onClick={() => {
                  setCreationType("photo");
                  setShowForm(showForm && creationType === "photo" ? false : true);
                  setMessage("");
                }}
                className="h-8 px-3 text-xs bg-white/90 backdrop-blur-sm shadow-md"
              >
                <ImagePlus className="w-3 h-3 mr-1" />
                Add Photo
              </Button>
            </>
          )}
          <Button
            size="sm"
            variant="outline"
            onClick={onClose}
            className="h-8 w-8 p-0 bg-white/90 backdrop-blur-sm shadow-md"
          >
            <X className="w-4 h-4" />
          </Button>
        </div>

        {/* Placing instruction */}
        {placingNote && (
          <div className="fixed bottom-6 left-1/2 -translate-x-1/2 z-[1060]">
            <div className="bg-black/70 text-white px-4 py-2 rounded-full text-xs backdrop-blur-sm shadow-lg" style={{ fontFamily: TYPEWRITER_FONT }}>
              Drag the note to position it, then click "Pin it here"
            </div>
          </div>
        )}

        {/* Note creation form - floating */}
        {showForm && creationType === "note" && (
          <div data-toolbar className="fixed top-14 right-4 z-[1060]" style={{ width: `${NOTE_SIZE}px` }}>
            <div
              className="p-3 rounded-sm shadow-xl relative flex flex-col"
              style={{
                backgroundColor: selectedColor,
                height: `${NOTE_SIZE}px`,
                transform: "rotate(-1deg)",
                boxShadow: "3px 4px 16px rgba(0,0,0,0.2)",
              }}
            >
              <Button
                variant="ghost"
                size="sm"
                onClick={resetForm}
                className="absolute top-1 right-1 h-5 w-5 p-0 text-black/40 hover:text-black/80 hover:bg-transparent"
              >
                <X className="w-3 h-3" />
              </Button>

              <input
                type="text"
                value={authorName}
                onChange={(e) => setAuthorName(e.target.value)}
                placeholder="Your name (optional)"
                className="w-full bg-transparent border-none outline-none text-[10px] text-black/60 placeholder:text-black/30 mb-1 flex-shrink-0"
                style={{ fontFamily: TYPEWRITER_FONT }}
              />
              <textarea
                value={message}
                onChange={(e) => {
                  if (e.target.value.length <= MAX_MESSAGE_LENGTH) setMessage(e.target.value);
                }}
                placeholder="Leave a note..."
                rows={2}
                maxLength={MAX_MESSAGE_LENGTH}
                className="w-full bg-transparent border-none outline-none text-[10px] text-black/80 placeholder:text-black/30 resize-none flex-1"
                style={{ fontFamily: TYPEWRITER_FONT }}
              />
              <div className="flex items-center justify-between flex-shrink-0">
                <span className="text-[8px] text-black/25" style={{ fontFamily: TYPEWRITER_FONT }}>
                  {message.length}/{MAX_MESSAGE_LENGTH}
                </span>
              </div>

              <div className="flex items-center justify-between mt-1 flex-shrink-0">
                <div className="flex items-center gap-1">
                  {POSTIT_COLORS.map((color) => (
                    <button
                      key={color}
                      onClick={() => setSelectedColor(color)}
                      className={`w-3 h-3 rounded-full border-2 transition-transform ${
                        selectedColor === color
                          ? "border-black/40 scale-110"
                          : "border-black/10"
                      }`}
                      style={{ backgroundColor: color }}
                    />
                  ))}
                </div>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={handleStartPlacing}
                  disabled={!message.trim()}
                  className="h-4 px-1 text-[9px] text-black/50 hover:text-black/80 hover:bg-transparent disabled:opacity-30"
                  style={{ fontFamily: TYPEWRITER_FONT }}
                >
                  Place →
                </Button>
              </div>
            </div>
          </div>
        )}

        {/* Photo creation form - floating polaroid */}
        {showForm && creationType === "photo" && (
          <div data-toolbar className="fixed top-14 right-4 z-[1060]" style={{ width: `${NOTE_SIZE}px` }}>
            <div
              className="rounded-sm shadow-xl relative flex flex-col overflow-hidden"
              style={{
                backgroundColor: "#FFFFFF",
                transform: "rotate(1deg)",
                boxShadow: "3px 4px 16px rgba(0,0,0,0.2)",
                padding: "6px 6px 8px 6px",
              }}
            >
              <Button
                variant="ghost"
                size="sm"
                onClick={resetForm}
                className="absolute top-0.5 right-0.5 h-5 w-5 p-0 text-black/30 hover:text-black/70 hover:bg-transparent z-10"
              >
                <X className="w-3 h-3" />
              </Button>

              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                onChange={handleImageSelect}
                className="hidden"
              />

              {imagePreview ? (
                <div
                  className="relative rounded-[2px] overflow-hidden cursor-pointer"
                  onClick={() => fileInputRef.current?.click()}
                >
                  <img
                    src={imagePreview}
                    alt="Preview"
                    className="w-full aspect-square object-cover"
                  />
                  <div className="absolute inset-0 bg-black/0 hover:bg-black/10 transition-colors flex items-center justify-center">
                    <span className="text-white/0 hover:text-white/80 text-[9px]" style={{ fontFamily: TYPEWRITER_FONT }}>
                      Change
                    </span>
                  </div>
                </div>
              ) : (
                <div
                  className="aspect-square rounded-[2px] border-2 border-dashed border-gray-200 flex flex-col items-center justify-center cursor-pointer hover:border-gray-300 transition-colors"
                  onClick={() => fileInputRef.current?.click()}
                >
                  <ImagePlus className="w-5 h-5 text-gray-300 mb-1" />
                  <span className="text-[9px] text-gray-300" style={{ fontFamily: TYPEWRITER_FONT }}>
                    Choose photo
                  </span>
                </div>
              )}

              <div className="mt-1 flex-shrink-0">
                <input
                  type="text"
                  value={message}
                  onChange={(e) => {
                    if (e.target.value.length <= 60) setMessage(e.target.value);
                  }}
                  placeholder="Add a caption..."
                  maxLength={60}
                  className="w-full bg-transparent border-none outline-none text-[9px] text-black/70 placeholder:text-black/25 text-center"
                  style={{ fontFamily: TYPEWRITER_FONT }}
                />
              </div>

              <div className="flex items-center justify-between mt-0.5 flex-shrink-0">
                <input
                  type="text"
                  value={authorName}
                  onChange={(e) => setAuthorName(e.target.value)}
                  placeholder="Your name"
                  className="w-16 bg-transparent border-none outline-none text-[8px] text-black/40 placeholder:text-black/20"
                  style={{ fontFamily: TYPEWRITER_FONT }}
                />
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={handleStartPlacing}
                  disabled={!selectedImage}
                  className="h-4 px-1 text-[9px] text-black/50 hover:text-black/80 hover:bg-transparent disabled:opacity-30"
                  style={{ fontFamily: TYPEWRITER_FONT }}
                >
                  Place →
                </Button>
              </div>
            </div>
          </div>
        )}
      </div>
    </>
  );
}
