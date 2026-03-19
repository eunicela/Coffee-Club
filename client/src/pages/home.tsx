import { useState, useEffect, useCallback } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { queryClient, apiRequest, getAdminToken } from "@/lib/queryClient";
import { MapContainer } from "@/components/map-container";
import { Sidebar } from "@/components/sidebar-new";
import { PostcardModal } from "@/components/postcard-modal";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { AlertCircle, RefreshCw, X, Info, SlidersHorizontal, Coffee, Wifi, Plug, Armchair, Sun, Music, Sparkles, MapPin, MapPinPlus, Sunrise, Moon, Calendar, Activity, Settings, LogOut, CheckCircle2 } from "lucide-react";
import { LocationCard } from "@/components/location-card";
import { SearchInput } from "@/components/search-input";
import { RecentActivity } from "@/components/recent-activity";
import { PromotePinModal, type PromotePinData } from "@/components/promote-pin-modal";

const MOBILE_TAG_OPTIONS = [
  { key: "hasWifi", name: "Wifi", icon: Wifi },
  { key: "hasSockets", name: "Sockets", icon: Plug },
  { key: "hasTablesSeats", name: "Tables & Seats", icon: Armchair },
  { key: "hasOutdoorSeating", name: "Outdoor", icon: Sun },
  { key: "hasMusic", name: "Music", icon: Music },
  { key: "hasAesthetic", name: "Aesthetic", icon: Sparkles },
  { key: "hasEarlyBird", name: "Early Bird", icon: Sunrise },
  { key: "hasLateNight", name: "Late Night", icon: Moon },
  { key: "hasWeekendHours", name: "Weekends", icon: Calendar },
] as const;
import { Emoji } from "react-apple-emojis";
import { useToast } from "@/hooks/use-toast";
import type { Location, CommunityPin } from "@/lib/types";

export default function Home() {
  const { toast } = useToast();
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedLocation, setSelectedLocation] = useState<Location | null>(null);
  const [centerOnSelect, setCenterOnSelect] = useState(false);
  const [selectTrigger, setSelectTrigger] = useState(0);
  const [mapBounds, setMapBounds] = useState<{
    north: number;
    south: number;
    east: number;
    west: number;
  } | null>(null);
  const [showAbout, setShowAbout] = useState(false);
  const [postcardLocation, setPostcardLocation] = useState<Location | null>(null);
  const [selectedTags, setSelectedTags] = useState<Set<string>>(new Set());
  const [showMobileFilters, setShowMobileFilters] = useState(false);
  const [showDropPin, setShowDropPin] = useState(false);
  const [showRecentActivity, setShowRecentActivity] = useState(false);
  const [pinName, setPinName] = useState("");
  const [pinAddress, setPinAddress] = useState("");
  const [pinMessage, setPinMessage] = useState("");
  const [pinAuthor, setPinAuthor] = useState("");
  const [pinImage, setPinImage] = useState<File | null>(null);
  const [pinImagePreview, setPinImagePreview] = useState<string | null>(null);
  const [isAdminLoggedIn, setIsAdminLoggedIn] = useState(false);
  const [showAdminLogin, setShowAdminLogin] = useState(false);
  const [adminPassword, setAdminPassword] = useState("");
  const [aboutTapCount, setAboutTapCount] = useState(0);
  const [aboutTapTimer, setAboutTapTimer] = useState<ReturnType<typeof setTimeout> | null>(null);
  const [promotingPin, setPromotingPin] = useState<CommunityPin | null>(null);
  const [showAdminDashboard, setShowAdminDashboard] = useState(false);

  const isLocalDev = (() => {
    if (import.meta.env.VITE_REPLIT_DEPLOYMENT) return false;
    const host = window.location.hostname;
    if (host.endsWith('.replit.app') || host.endsWith('.eunified.world')) return false;
    if (host.endsWith('.replit.dev') || host === 'localhost' || host === '127.0.0.1' || host === '0.0.0.0') return true;
    return false;
  })();

  const isDevelopment = isLocalDev || isAdminLoggedIn;

  useEffect(() => {
    const token = getAdminToken();
    if (token) {
      fetch("/api/admin/check", { headers: { Authorization: `Bearer ${token}` } })
        .then(r => r.json())
        .then(d => { if (d.isAdmin) setIsAdminLoggedIn(true); else localStorage.removeItem("adminToken"); })
        .catch(() => localStorage.removeItem("adminToken"));
    }
  }, []);

  const handleAboutTitleTap = useCallback(() => {
    if (aboutTapTimer) clearTimeout(aboutTapTimer);
    const newCount = aboutTapCount + 1;
    if (newCount >= 5) {
      setAboutTapCount(0);
      setShowAdminLogin(true);
      return;
    }
    setAboutTapCount(newCount);
    setAboutTapTimer(setTimeout(() => setAboutTapCount(0), 1500));
  }, [aboutTapCount, aboutTapTimer]);

  const handleAdminLogin = async () => {
    try {
      const res = await fetch("/api/admin/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ password: adminPassword }),
      });
      if (!res.ok) {
        toast({ title: "Wrong password", variant: "destructive" });
        return;
      }
      const { token } = await res.json();
      localStorage.setItem("adminToken", token);
      setIsAdminLoggedIn(true);
      setShowAdminLogin(false);
      setAdminPassword("");
      toast({ title: "Admin mode enabled" });
    } catch {
      toast({ title: "Login failed", variant: "destructive" });
    }
  };

  const handleAdminLogout = async () => {
    const token = getAdminToken();
    if (token) {
      await fetch("/api/admin/logout", { method: "POST", headers: { Authorization: `Bearer ${token}` } }).catch(() => {});
    }
    localStorage.removeItem("adminToken");
    setIsAdminLoggedIn(false);
    toast({ title: "Admin mode disabled" });
  };

  // Fetch all locations
  const { data: allLocations = [], isLoading, error } = useQuery<Location[]>({
    queryKey: ["/api/locations"],
    retry: 1,
    staleTime: 30000,
    refetchInterval: (query) => {
      const data = query.state.data;
      if (!data || data.length === 0) return 5000;
      return false;
    },
  });

  // Sync from Notion mutation (only in development)
  const syncMutation = useMutation({
    mutationFn: async () => {
      const response = await apiRequest("POST", "/api/sync-notion");
      return response.json();
    },
    onSuccess: (data) => {
      toast({
        title: "Sync Complete",
        description: data.message,
      });
      queryClient.invalidateQueries({ queryKey: ["/api/locations"] });
    },
    onError: (error) => {
      toast({
        title: "Sync Failed",
        description: error instanceof Error ? error.message : "Failed to sync from Notion",
        variant: "destructive",
      });
    },
  });

  const handleSync = () => {
    syncMutation.mutate();
  };


  const { data: communityPinsData = [] } = useQuery<CommunityPin[]>({
    queryKey: ["/api/community-pins"],
  });

  const createPinMutation = useMutation({
    mutationFn: async (formData: FormData) => {
      const res = await fetch("/api/community-pins", {
        method: "POST",
        body: formData,
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({ error: "Failed to drop pin" }));
        throw new Error(err.error || "Failed to drop pin");
      }
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/community-pins"] });
      queryClient.invalidateQueries({ queryKey: ["/api/recent-activity"] });
      toast({ title: "Pin dropped!", description: "Your recommendation has been added to the map." });
      setShowDropPin(false);
      setPinName("");
      setPinAddress("");
      setPinMessage("");
      setPinAuthor("");
      setPinImage(null);
      setPinImagePreview(null);
    },
    onError: (error) => {
      toast({ title: "Error", description: error.message, variant: "destructive" });
    },
  });

  const promotePinMutation = useMutation({
    mutationFn: async (data: PromotePinData) => {
      const response = await apiRequest("POST", `/api/community-pins/${data.pinId}/promote`, data);
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/community-pins"] });
      queryClient.invalidateQueries({ queryKey: ["/api/recent-activity"] });
      queryClient.invalidateQueries({ queryKey: ["/api/locations"] });
      setPromotingPin(null);
      toast({ title: "Pin promoted!", description: "A new spot has been created in your Notion database." });
    },
    onError: (error) => {
      toast({ title: "Promote failed", description: error instanceof Error ? error.message : "Something went wrong", variant: "destructive" });
    },
  });

  const handlePromotePin = (id: number) => {
    const pin = communityPinsData.find(p => p.id === id);
    if (pin) setPromotingPin(pin);
  };

  const deletePinMutation = useMutation({
    mutationFn: async (id: number) => {
      const response = await apiRequest("DELETE", `/api/community-pins/${id}`);
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/community-pins"] });
      queryClient.invalidateQueries({ queryKey: ["/api/recent-activity"] });
      toast({ title: "Pin removed" });
    },
  });

  const handleSubmitPin = () => {
    if (!pinName.trim() || !pinAddress.trim() || !pinMessage.trim()) return;
    const formData = new FormData();
    formData.append("placeName", pinName.trim());
    formData.append("address", pinAddress.trim());
    formData.append("message", pinMessage.trim());
    if (pinAuthor.trim()) formData.append("authorName", pinAuthor.trim());
    if (pinImage) formData.append("image", pinImage);
    createPinMutation.mutate(formData);
  };

  // Filter locations based on search query, tags, and optionally map bounds
  const filteredLocations = allLocations.filter((location) => {
    // Apply search filter
    if (searchQuery) {
      const query = searchQuery.toLowerCase();
      const matchesSearch = 
        location.name.toLowerCase().includes(query) ||
        location.description.toLowerCase().includes(query);
      
      if (!matchesSearch) return false;
    }

    // Apply tag filter
    if (selectedTags.size > 0) {
      const matchesTags = Array.from(selectedTags).every(
        (tagKey) => !!location[tagKey as keyof Location]
      );
      if (!matchesTags) return false;
    }

    if (window.innerWidth >= 768 && mapBounds && location.latitude && location.longitude) {
      return (
        location.latitude <= mapBounds.north &&
        location.latitude >= mapBounds.south &&
        location.longitude <= mapBounds.east &&
        location.longitude >= mapBounds.west
      );
    }

    // Show all locations that match search criteria
    return true;
  });

  const handleLocationSelect = (location: Location) => {
    setCenterOnSelect(true);
    setSelectTrigger(prev => prev + 1);
    setSelectedLocation(location);
  };

  const handleMapMarkerSelect = (location: Location) => {
    setCenterOnSelect(false);
    setSelectedLocation(location);
    setTimeout(() => {
      const el = document.querySelector(`[data-location-id="${location.id}"]`);
      if (el) {
        el.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }
    }, 50);
  };




  if (error) {
    return (
      <div className="min-h-screen w-full flex items-center justify-center bg-background">
        <div className="text-center p-8">
          <AlertCircle className="h-12 w-12 text-destructive mx-auto mb-4" />
          <h1 className="text-2xl font-semibold text-foreground mb-2">Error Loading Locations</h1>
          <p className="text-muted-foreground mb-4">
            {error instanceof Error ? error.message : "Failed to load locations"}
          </p>
          <Button onClick={() => window.location.reload()}>
            Try Again
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="h-screen bg-background text-foreground relative overflow-hidden">
      {/* Main content area */}
      <div className="flex flex-1 h-full">
        {/* Desktop Sidebar */}
        <div className="hidden md:flex md:relative md:h-full md:w-96 md:flex-shrink-0 bg-background border-r border-border">
          <Sidebar
            locations={filteredLocations}
            isLoading={isLoading}
            searchQuery={searchQuery}
            onSearchChange={setSearchQuery}
            selectedLocation={selectedLocation}
            onLocationSelect={handleLocationSelect}
            onViewMore={setPostcardLocation}
            allLocations={allLocations}
            isDevelopment={isDevelopment}
            onSync={handleSync}
            isSyncing={syncMutation.isPending}
            isMobile={false}
            selectedTags={selectedTags}
            onTagToggle={(tagKey) => {
              setSelectedTags((prev) => {
                const next = new Set(prev);
                if (next.has(tagKey)) {
                  next.delete(tagKey);
                } else {
                  next.add(tagKey);
                }
                return next;
              });
            }}
          />
        </div>

        {/* Map Container */}
        <div className="flex-1 h-full">
          <MapContainer
            locations={filteredLocations}
            communityPins={communityPinsData}
            selectedLocation={selectedLocation}
            centerOnSelect={centerOnSelect}
            selectTrigger={selectTrigger}
            onLocationSelect={handleMapMarkerSelect}
            onViewMore={setPostcardLocation}
            onBoundsChange={setMapBounds}
            theme="light"
            onPromotePin={handlePromotePin}
            onDeletePin={(id) => deletePinMutation.mutate(id)}
            isDevelopment={isDevelopment}
          />
        </div>
      </div>

      {/* Mobile floating search + filters */}
      <div className="md:hidden fixed top-0 left-0 right-0 z-[1025] p-3 pb-0">
        <div className="flex items-center gap-2">
          <div className="flex-1">
            <SearchInput
              value={searchQuery}
              onChange={setSearchQuery}
              placeholder="Search spots..."
              className="shadow-lg"
            />
          </div>
          <button
            onClick={() => setShowMobileFilters(!showMobileFilters)}
            className={`relative h-10 w-10 flex items-center justify-center rounded-lg border shadow-lg transition-colors flex-shrink-0 ${
              showMobileFilters || selectedTags.size > 0
                ? 'bg-primary text-primary-foreground border-primary'
                : 'bg-background text-foreground border-border'
            }`}
          >
            <SlidersHorizontal className="w-4 h-4" />
            {selectedTags.size > 0 && !showMobileFilters && (
              <span className="absolute -top-1 -right-1 w-4 h-4 bg-destructive text-destructive-foreground text-[10px] rounded-full flex items-center justify-center">
                {selectedTags.size}
              </span>
            )}
          </button>
        </div>

        {showMobileFilters && (
          <div className="mt-2 bg-background/95 backdrop-blur-md rounded-xl border border-border shadow-lg p-3 space-y-3">
            <div>
              <p className="text-[10px] font-semibold text-muted-foreground uppercase tracking-wider mb-1.5">Features & Vibes</p>
              <div className="flex flex-wrap gap-1.5">
                {MOBILE_TAG_OPTIONS.map((tag) => {
                  const Icon = tag.icon;
                  const isSelected = selectedTags.has(tag.key);
                  return (
                    <button
                      key={tag.key}
                      onClick={() => {
                        setSelectedTags((prev) => {
                          const next = new Set(prev);
                          if (next.has(tag.key)) next.delete(tag.key);
                          else next.add(tag.key);
                          return next;
                        });
                      }}
                      className={`inline-flex items-center px-2 py-1 rounded-full text-xs font-medium transition-colors ${
                        isSelected
                          ? 'bg-primary text-primary-foreground'
                          : 'bg-muted text-muted-foreground'
                      }`}
                    >
                      <Icon className="w-3 h-3 mr-1" />
                      {tag.name}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Mobile bottom sheet */}
      <div className="md:hidden fixed bottom-0 left-0 right-0 z-[1020] bg-background border-t border-border rounded-t-2xl shadow-[0_-4px_20px_rgba(0,0,0,0.1)]"
        style={{ height: '40vh' }}
      >
        <div className="flex items-center justify-center pt-2 pb-1">
          <div className="w-10 h-1 rounded-full bg-border" />
        </div>
        <div className="flex items-center justify-between px-3 pb-2">
          <span className="text-xs text-muted-foreground font-medium">
            {filteredLocations.length} {filteredLocations.length === 1 ? 'spot' : 'spots'}
            {selectedTags.size > 0 && ' filtered'}
          </span>
        </div>
        <div className="h-[calc(40vh-52px)] overflow-y-auto px-3 pb-3">
          {isLoading ? (
            <div className="space-y-2">
              {Array.from({ length: 3 }).map((_, i) => (
                <div key={i} className="h-20 rounded-xl bg-muted animate-pulse" />
              ))}
            </div>
          ) : filteredLocations.length === 0 ? (
            <div className="text-center py-6">
              <p className="text-sm text-muted-foreground">No spots found</p>
              <p className="text-xs text-muted-foreground mt-1">Try adjusting your search or filters</p>
            </div>
          ) : (
            <div className="space-y-2">
              {filteredLocations.map((location) => (
                <LocationCard
                  key={location.id}
                  location={location}
                  isSelected={selectedLocation?.id === location.id}
                  onViewMore={setPostcardLocation}
                  onClick={() => handleLocationSelect(location)}
                />
              ))}
            </div>
          )}
        </div>
      </div>

      {postcardLocation && (
        <PostcardModal
          location={postcardLocation}
          onClose={() => setPostcardLocation(null)}
          isDevelopment={isDevelopment}
        />
      )}

      {promotingPin && (
        <PromotePinModal
          pin={promotingPin}
          onClose={() => setPromotingPin(null)}
          onSubmit={(data) => promotePinMutation.mutate(data)}
          isPending={promotePinMutation.isPending}
        />
      )}

      {/* Bottom right pills */}
      <div className="fixed bottom-[calc(40vh+8px)] md:bottom-4 right-4 z-[1040] flex gap-2">
        <button
          onClick={() => setShowDropPin(true)}
          className="bg-background/90 backdrop-blur-sm border border-border hand-drawn-badge px-3 py-2 text-xs font-medium text-muted-foreground hover:text-foreground hover:bg-background/95 transition-all duration-200 shadow-lg"
        >
          <MapPinPlus className="w-3 h-3 mr-1 inline" />
          Recommend a Spot
        </button>
        <button
          onClick={() => setShowRecentActivity(true)}
          className="bg-background/90 backdrop-blur-sm border border-border hand-drawn-badge px-3 py-2 text-xs font-medium text-muted-foreground hover:text-foreground hover:bg-background/95 transition-all duration-200 shadow-lg"
        >
          <Activity className="w-3 h-3 mr-1 inline" />
          Recent Activity
        </button>
        <button
          onClick={() => setShowAbout(true)}
          className="bg-background/90 backdrop-blur-sm border border-border hand-drawn-badge px-3 py-2 text-xs font-medium text-muted-foreground hover:text-foreground hover:bg-background/95 transition-all duration-200 shadow-lg"
        >
          <Info className="w-3 h-3 mr-1 inline" />
          About
        </button>
      </div>

      {/* About modal */}
      {showAbout && (
        <>
          <div 
            className="fixed inset-0 bg-black/50 z-[1050]"
            onClick={() => setShowAbout(false)}
          />
          <div className="fixed top-1/2 left-1/2 transform -translate-x-1/2 -translate-y-1/2 z-[1060] bg-background paper-texture border border-border hand-drawn-card p-6 max-w-sm w-[90vw] shadow-xl">
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center space-x-2">
                <h3
                  className="font-semibold text-foreground text-lg font-bubble select-none cursor-default"
                  onClick={handleAboutTitleTap}
                >
                  About
                </h3>
              </div>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => { setShowAbout(false); setShowAdminLogin(false); setAdminPassword(""); }}
                className="h-6 w-6 p-0"
              >
                <X className="w-3 h-3" />
              </Button>
            </div>
            <p className="text-sm text-muted-foreground leading-relaxed mb-3">
              Here's a map of all the coffee shops I've visited, ranked by their atmosphere, work vibes, and overall workability.
            </p>
            <p className="text-sm text-muted-foreground leading-relaxed mb-4">
              Made by{" "}
              <a 
                href="https://x.com/eunifiedworld" 
                target="_blank" 
                rel="noopener noreferrer"
                className="text-foreground font-medium hover:underline"
              >
                Eunice (@eunifiedworld)
              </a>.
            </p>
            {showAdminLogin && !isAdminLoggedIn && (
              <div className="border-t border-border pt-3 mt-2">
                <div className="flex gap-2">
                  <Input
                    type="password"
                    placeholder="Password"
                    value={adminPassword}
                    onChange={(e) => setAdminPassword(e.target.value)}
                    onKeyDown={(e) => e.key === "Enter" && handleAdminLogin()}
                    className="text-xs h-8"
                  />
                  <Button size="sm" onClick={handleAdminLogin} className="h-8 text-xs px-3">
                    Login
                  </Button>
                </div>
              </div>
            )}
            {isAdminLoggedIn && (
              <div className="border-t border-border pt-3 mt-2 flex items-center justify-between">
                <span className="text-xs text-muted-foreground">Admin mode active</span>
                <Button variant="ghost" size="sm" onClick={handleAdminLogout} className="h-6 text-xs px-2">
                  Logout
                </Button>
              </div>
            )}
          </div>
        </>
      )}

      {/* Drop Pin form modal */}
      {showDropPin && (
        <>
          <div
            className="fixed inset-0 bg-black/40 z-[1050] backdrop-blur-sm"
            onClick={() => {
              setShowDropPin(false);
              setPinName("");
              setPinAddress("");
              setPinMessage("");
              setPinAuthor("");
              setPinImage(null);
              setPinImagePreview(null);
            }}
          />
          <div className="fixed inset-0 z-[1060] flex items-center justify-center p-4 sm:p-6 pointer-events-none">
            <div
              className="bg-[#f5f0e8] paper-texture hand-drawn-card shadow-2xl max-w-md w-full pointer-events-auto max-h-[90vh] overflow-y-auto"
              style={{
                transform: "rotate(-0.5deg)",
                boxShadow: "4px 6px 20px rgba(0,0,0,0.15), 0 0 0 1px rgba(0,0,0,0.05)",
              }}
              onClick={(e) => e.stopPropagation()}
            >
              <div className="p-6 sm:p-8">
                <div className="flex justify-between items-center mb-6">
                  <h3 className="text-lg text-gray-800 font-bubble">Recommend a Spot</h3>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => {
                      setShowDropPin(false);
                      setPinName("");
                      setPinAddress("");
                      setPinMessage("");
                      setPinAuthor("");
                      setPinImage(null);
                      setPinImagePreview(null);
                    }}
                    className="h-7 w-7 p-0 text-gray-500 hover:text-gray-800"
                  >
                    <X className="w-4 h-4" />
                  </Button>
                </div>

                <div className="space-y-4">
                  <div>
                    <label className="text-sm text-gray-600 mb-1.5 block" style={{ fontFamily: "'Courier New', Courier, monospace" }}>
                      Place Name *
                    </label>
                    <Input
                      value={pinName}
                      onChange={(e) => setPinName(e.target.value)}
                      placeholder="e.g. Blue Bottle Coffee"
                      className="hand-drawn-input bg-white/60 border-gray-300 text-gray-800 placeholder:text-gray-400"
                    />
                  </div>

                  <div>
                    <label className="text-sm text-gray-600 mb-1.5 block" style={{ fontFamily: "'Courier New', Courier, monospace" }}>
                      Address *
                    </label>
                    <Input
                      value={pinAddress}
                      onChange={(e) => setPinAddress(e.target.value)}
                      placeholder="e.g. 315 Linden St, San Francisco, CA"
                      className="hand-drawn-input bg-white/60 border-gray-300 text-gray-800 placeholder:text-gray-400"
                    />
                  </div>

                  <div>
                    <label className="text-sm text-gray-600 mb-1.5 block" style={{ fontFamily: "'Courier New', Courier, monospace" }}>
                      Why should people go here? *
                    </label>
                    <Textarea
                      value={pinMessage}
                      onChange={(e) => setPinMessage(e.target.value)}
                      placeholder="Amazing pour-over, cozy atmosphere, great for working..."
                      rows={3}
                      className="hand-drawn-input bg-white/60 border-gray-300 text-gray-800 placeholder:text-gray-400 resize-none"
                    />
                  </div>

                  <div>
                    <label className="text-sm text-gray-600 mb-1.5 block" style={{ fontFamily: "'Courier New', Courier, monospace" }}>
                      Photo (optional)
                    </label>
                    <div className="flex items-center gap-3">
                      <label className="cursor-pointer inline-flex items-center px-3 py-2 rounded-md border border-gray-300 bg-white/60 text-xs text-gray-600 hover:bg-white/80 transition-colors" style={{ fontFamily: "'Courier New', Courier, monospace" }}>
                        <MapPin className="w-3 h-3 mr-1.5" />
                        {pinImage ? "Change Photo" : "Upload Photo"}
                        <input
                          type="file"
                          accept="image/*"
                          className="hidden"
                          onChange={(e) => {
                            const file = e.target.files?.[0];
                            if (file) {
                              setPinImage(file);
                              const reader = new FileReader();
                              reader.onload = () => setPinImagePreview(reader.result as string);
                              reader.readAsDataURL(file);
                            }
                          }}
                        />
                      </label>
                      {pinImagePreview && (
                        <div className="relative">
                          <img src={pinImagePreview} alt="Preview" className="w-12 h-12 object-cover rounded-md border border-gray-200" />
                          <button
                            onClick={() => { setPinImage(null); setPinImagePreview(null); }}
                            className="absolute -top-1 -right-1 w-4 h-4 bg-black/50 text-white rounded-full flex items-center justify-center text-[8px]"
                          >
                            x
                          </button>
                        </div>
                      )}
                    </div>
                  </div>

                  <div>
                    <label className="text-sm text-gray-600 mb-1.5 block" style={{ fontFamily: "'Courier New', Courier, monospace" }}>
                      Your Name (optional)
                    </label>
                    <Input
                      value={pinAuthor}
                      onChange={(e) => setPinAuthor(e.target.value)}
                      placeholder="Anonymous"
                      className="hand-drawn-input bg-white/60 border-gray-300 text-gray-800 placeholder:text-gray-400"
                    />
                  </div>
                </div>

                <div className="mt-6 pt-4 border-t border-gray-300/60">
                  <Button
                    onClick={handleSubmitPin}
                    disabled={!pinName.trim() || !pinAddress.trim() || !pinMessage.trim() || createPinMutation.isPending}
                    className="w-full hand-drawn-button"
                  >
                    {createPinMutation.isPending ? "Submitting..." : "Recommend this Spot"}
                  </Button>
                </div>
              </div>
            </div>
          </div>
        </>
      )}

      {showRecentActivity && (
        <RecentActivity
          onClose={() => setShowRecentActivity(false)}
          onLocationClick={(locationId) => {
            const loc = allLocations.find(l => l.id === locationId);
            if (loc) setPostcardLocation(loc);
          }}
        />
      )}

      {isDevelopment && (
        <button
          onClick={() => setShowAdminDashboard(true)}
          className="fixed top-4 right-4 z-[1040] w-9 h-9 rounded-full bg-background/90 backdrop-blur-sm border border-border shadow-lg flex items-center justify-center text-muted-foreground hover:text-foreground hover:bg-background transition-colors"
        >
          <Settings className="w-4 h-4" />
        </button>
      )}

      {showAdminDashboard && (
        <>
          <div
            className="fixed inset-0 bg-black/50 z-[1050]"
            onClick={() => setShowAdminDashboard(false)}
          />
          <div className="fixed top-1/2 left-1/2 transform -translate-x-1/2 -translate-y-1/2 z-[1060] bg-background paper-texture border border-border hand-drawn-card p-6 max-w-sm w-[90vw] shadow-xl">
            <div className="flex items-center justify-between mb-4">
              <h3 className="font-semibold text-foreground text-lg font-bubble">Admin Dashboard</h3>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => setShowAdminDashboard(false)}
                className="h-6 w-6 p-0"
              >
                <X className="w-3 h-3" />
              </Button>
            </div>

            <div className="space-y-4">
              <div className="p-4 rounded-lg border border-border bg-muted/30">
                <div className="flex items-center justify-between mb-2">
                  <div>
                    <p className="text-sm font-medium text-foreground">Notion Sync</p>
                    <p className="text-xs text-muted-foreground">Pull latest data from Notion</p>
                  </div>
                </div>
                <Button
                  onClick={() => {
                    handleSync();
                  }}
                  disabled={syncMutation.isPending}
                  className="w-full hand-drawn-button mt-2"
                  size="sm"
                >
                  {syncMutation.isPending ? (
                    <>
                      <RefreshCw className="w-3.5 h-3.5 mr-2 animate-spin" />
                      Syncing...
                    </>
                  ) : syncMutation.isSuccess ? (
                    <>
                      <CheckCircle2 className="w-3.5 h-3.5 mr-2" />
                      Synced — Sync Again
                    </>
                  ) : (
                    <>
                      <RefreshCw className="w-3.5 h-3.5 mr-2" />
                      Sync with Notion
                    </>
                  )}
                </Button>
              </div>

              {isAdminLoggedIn && (
                <div className="pt-3 border-t border-border">
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => {
                      handleAdminLogout();
                      setShowAdminDashboard(false);
                    }}
                    className="w-full text-xs text-muted-foreground hover:text-foreground"
                  >
                    <LogOut className="w-3.5 h-3.5 mr-2" />
                    Sign Out of Admin
                  </Button>
                </div>
              )}
            </div>
          </div>
        </>
      )}
    </div>
  );
}
