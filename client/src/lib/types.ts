export interface Location {
  id: number;
  notionId: string;
  name: string;
  description: string;
  price: number; // 0 = Free, 1-3 = $ to $$$
  photo?: string | null;
  photos?: string[] | null;
  notes?: string | null;
  postcardImage?: string | null;
  postcardImages?: string[] | null;
  address: string;
  type: string;
  subtype: string;
  lastVisited?: string | null;
  latitude?: number | null;
  longitude?: number | null;
  hasWifi?: boolean;
  hasSockets?: boolean;
  hasTablesSeats?: boolean;
  hasMusic?: boolean;
  hasEnvironment?: boolean;
  hasAesthetic?: boolean;
  hasSocial?: boolean;
  hasWork?: boolean;
  hasReading?: boolean;
  hasOutdoorSeating?: boolean;
  hasEarlyBird?: boolean;
  hasLateNight?: boolean;
  hasWeekendHours?: boolean;
  has24_7?: boolean;
  createdAt: Date;
  updatedAt: Date;
}

export interface PostitNote {
  id: number;
  locationId: number;
  type: string;
  authorName: string | null;
  message: string;
  imageUrl: string | null;
  color: string;
  positionX: number;
  positionY: number;
  createdAt: string;
}

export interface CommunityPin {
  id: number;
  latitude: number;
  longitude: number;
  placeName: string;
  address: string;
  message: string;
  authorName: string | null;
  imageUrl: string | null;
  promoted: boolean;
  createdAt: string;
}

export interface LocationBounds {
  north: number;
  south: number;
  east: number;
  west: number;
}

export interface NotionSyncResponse {
  message: string;
  syncedCount: number;
  totalNotionLocations: number;
  errors?: string[];
}
