import { locations, postitNotes, communityPins, type Location, type InsertLocation, type PostitNote, type InsertPostitNote, type CommunityPin, type InsertCommunityPin } from "@shared/schema";
import { db } from "./db";
import { eq, and, gte, lte, or, ilike, desc } from "drizzle-orm";

export interface IStorage {
  getAllLocations(): Promise<Location[]>;
  getLocation(id: number): Promise<Location | undefined>;
  getLocationByNotionId(notionId: string): Promise<Location | undefined>;
  upsertLocation(location: InsertLocation): Promise<Location>;
  deleteLocationByNotionId(notionId: string): Promise<boolean>;
  getLocationsInBounds(bounds: {
    north: number;
    south: number;
    east: number;
    west: number;
  }): Promise<Location[]>;
  searchLocations(query: string): Promise<Location[]>;
  getPostitNotes(locationId: number): Promise<PostitNote[]>;
  getAllPostitNotes(): Promise<PostitNote[]>;
  createPostitNote(note: InsertPostitNote): Promise<PostitNote>;
  deletePostitNote(id: number): Promise<boolean>;
  getAllCommunityPins(): Promise<CommunityPin[]>;
  getCommunityPin(id: number): Promise<CommunityPin | undefined>;
  createCommunityPin(pin: InsertCommunityPin): Promise<CommunityPin>;
  promoteCommunityPin(id: number): Promise<CommunityPin | undefined>;
  deleteCommunityPin(id: number): Promise<boolean>;
  getRecentActivity(limit?: number): Promise<Array<{
    activityType: "note" | "photo" | "pin";
    id: number;
    message: string;
    authorName: string | null;
    imageUrl: string | null;
    createdAt: Date;
    locationId?: number;
    locationName?: string;
    placeName?: string;
    color?: string;
  }>>;
}

export class DatabaseStorage implements IStorage {
  private getDb() {
    if (!db) throw new Error("Database not available");
    return db;
  }

  async getAllLocations(): Promise<Location[]> {
    return await this.getDb().select().from(locations);
  }

  async getLocation(id: number): Promise<Location | undefined> {
    const [location] = await this.getDb().select().from(locations).where(eq(locations.id, id));
    return location || undefined;
  }

  async getLocationByNotionId(notionId: string): Promise<Location | undefined> {
    const [location] = await this.getDb().select().from(locations).where(eq(locations.notionId, notionId));
    return location || undefined;
  }

  async upsertLocation(insertLocation: InsertLocation): Promise<Location> {
    const existing = await this.getLocationByNotionId(insertLocation.notionId);
    
    if (existing) {
      const [updated] = await this.getDb()
        .update(locations)
        .set({
          ...insertLocation,
          updatedAt: new Date(),
        })
        .where(eq(locations.notionId, insertLocation.notionId))
        .returning();
      return updated;
    } else {
      const [created] = await this.getDb()
        .insert(locations)
        .values(insertLocation)
        .returning();
      return created;
    }
  }

  async getLocationsInBounds(bounds: {
    north: number;
    south: number;
    east: number;
    west: number;
  }): Promise<Location[]> {
    return await this.getDb().select().from(locations).where(
      and(
        lte(locations.latitude, bounds.north),
        gte(locations.latitude, bounds.south),
        lte(locations.longitude, bounds.east),
        gte(locations.longitude, bounds.west)
      )
    );
  }

  async deleteLocationByNotionId(notionId: string): Promise<boolean> {
    const result = await this.getDb().delete(locations).where(eq(locations.notionId, notionId)).returning();
    return result.length > 0;
  }

  async searchLocations(query: string): Promise<Location[]> {
    const searchTerm = `%${query}%`;
    return await this.getDb().select().from(locations).where(
      or(
        ilike(locations.name, searchTerm),
        ilike(locations.description, searchTerm),
        ilike(locations.type, searchTerm),
        ilike(locations.subtype, searchTerm),
        ilike(locations.address, searchTerm)
      )
    );
  }

  async getPostitNotes(locationId: number): Promise<PostitNote[]> {
    return await this.getDb().select().from(postitNotes).where(eq(postitNotes.locationId, locationId)).orderBy(desc(postitNotes.createdAt));
  }

  async getAllPostitNotes(): Promise<PostitNote[]> {
    return await this.getDb().select().from(postitNotes);
  }

  async createPostitNote(note: InsertPostitNote): Promise<PostitNote> {
    const [created] = await this.getDb().insert(postitNotes).values(note).returning();
    return created;
  }

  async deletePostitNote(id: number): Promise<boolean> {
    const result = await this.getDb().delete(postitNotes).where(eq(postitNotes.id, id)).returning();
    return result.length > 0;
  }

  async getAllCommunityPins(): Promise<CommunityPin[]> {
    return await this.getDb().select().from(communityPins).orderBy(desc(communityPins.createdAt));
  }

  async getCommunityPin(id: number): Promise<CommunityPin | undefined> {
    const [pin] = await this.getDb().select().from(communityPins).where(eq(communityPins.id, id));
    return pin || undefined;
  }

  async createCommunityPin(pin: InsertCommunityPin): Promise<CommunityPin> {
    const [created] = await this.getDb().insert(communityPins).values(pin).returning();
    return created;
  }

  async promoteCommunityPin(id: number): Promise<CommunityPin | undefined> {
    const [updated] = await this.getDb().update(communityPins).set({ promoted: true }).where(eq(communityPins.id, id)).returning();
    return updated || undefined;
  }

  async deleteCommunityPin(id: number): Promise<boolean> {
    const result = await this.getDb().delete(communityPins).where(eq(communityPins.id, id)).returning();
    return result.length > 0;
  }

  async getRecentActivity(limit: number = 50) {
    const database = this.getDb();
    const recentNotes = await database
      .select({
        id: postitNotes.id,
        type: postitNotes.type,
        message: postitNotes.message,
        authorName: postitNotes.authorName,
        imageUrl: postitNotes.imageUrl,
        createdAt: postitNotes.createdAt,
        locationId: postitNotes.locationId,
        color: postitNotes.color,
      })
      .from(postitNotes)
      .orderBy(desc(postitNotes.createdAt))
      .limit(limit);

    const recentPins = await database
      .select({
        id: communityPins.id,
        message: communityPins.message,
        authorName: communityPins.authorName,
        imageUrl: communityPins.imageUrl,
        createdAt: communityPins.createdAt,
        placeName: communityPins.placeName,
      })
      .from(communityPins)
      .orderBy(desc(communityPins.createdAt))
      .limit(limit);

    const allLocations = await database.select({ id: locations.id, name: locations.name }).from(locations);
    const locationMap = new Map(allLocations.map(l => [l.id, l.name]));

    const activities = [
      ...recentNotes.map(n => ({
        activityType: (n.type === "photo" ? "photo" : "note") as "note" | "photo",
        id: n.id,
        message: n.message,
        authorName: n.authorName,
        imageUrl: n.imageUrl,
        createdAt: n.createdAt,
        locationId: n.locationId,
        locationName: locationMap.get(n.locationId) || "Unknown",
        color: n.color,
      })),
      ...recentPins.map(p => ({
        activityType: "pin" as const,
        id: p.id,
        message: p.message,
        authorName: p.authorName,
        imageUrl: p.imageUrl,
        createdAt: p.createdAt,
        placeName: p.placeName,
      })),
    ];

    activities.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
    return activities.slice(0, limit);
  }
}

export class MemStorage implements IStorage {
  private locations: Map<number, Location>;
  private notionIdMap: Map<string, number>;
  private currentId: number;
  private postitNotes: Map<number, PostitNote>;
  private postitNoteId: number;
  private communityPinsMap: Map<number, CommunityPin>;
  private communityPinId: number;

  constructor() {
    this.locations = new Map();
    this.notionIdMap = new Map();
    this.currentId = 1;
    this.postitNotes = new Map();
    this.postitNoteId = 1;
    this.communityPinsMap = new Map();
    this.communityPinId = 1;
  }

  async getAllLocations(): Promise<Location[]> {
    return Array.from(this.locations.values());
  }

  async getLocation(id: number): Promise<Location | undefined> {
    return this.locations.get(id);
  }

  async getLocationByNotionId(notionId: string): Promise<Location | undefined> {
    const id = this.notionIdMap.get(notionId);
    if (id) {
      return this.locations.get(id);
    }
    return undefined;
  }

  async upsertLocation(insertLocation: InsertLocation): Promise<Location> {
    // Check if location already exists by Notion ID
    const existingId = this.notionIdMap.get(insertLocation.notionId);
    
    if (existingId) {
      // Update existing location
      const existing = this.locations.get(existingId)!;
      const updated: Location = {
        ...existing,
        ...insertLocation,
        id: existingId,
        updatedAt: new Date(),
      };
      this.locations.set(existingId, updated);
      return updated;
    } else {
      // Create new location
      const id = this.currentId++;
      const now = new Date();
      const location: Location = {
        ...insertLocation,
        id,
        photo: insertLocation.photo ?? null,
        photos: insertLocation.photos ?? null,
        notes: insertLocation.notes ?? null,
        postcardImage: insertLocation.postcardImage ?? null,
        postcardImages: insertLocation.postcardImages ?? null,
        latitude: insertLocation.latitude ?? null,
        longitude: insertLocation.longitude ?? null,
        lastVisited: insertLocation.lastVisited ?? null,
        hasWifi: insertLocation.hasWifi ?? false,
        hasSockets: insertLocation.hasSockets ?? false,
        hasTablesSeats: insertLocation.hasTablesSeats ?? false,
        hasMusic: insertLocation.hasMusic ?? false,
        hasEnvironment: insertLocation.hasEnvironment ?? false,
        hasAesthetic: insertLocation.hasAesthetic ?? false,
        hasSocial: insertLocation.hasSocial ?? false,
        hasWork: insertLocation.hasWork ?? false,
        hasReading: insertLocation.hasReading ?? false,
        hasOutdoorSeating: insertLocation.hasOutdoorSeating ?? false,
        hasEarlyBird: insertLocation.hasEarlyBird ?? false,
        hasLateNight: insertLocation.hasLateNight ?? false,
        hasWeekendHours: insertLocation.hasWeekendHours ?? false,
        has24_7: insertLocation.has24_7 ?? false,
        createdAt: now,
        updatedAt: now,
      };
      this.locations.set(id, location);
      this.notionIdMap.set(insertLocation.notionId, id);
      return location;
    }
  }

  async getLocationsInBounds(bounds: {
    north: number;
    south: number;
    east: number;
    west: number;
  }): Promise<Location[]> {
    return Array.from(this.locations.values()).filter(location => {
      if (!location.latitude || !location.longitude) {
        return false;
      }
      
      return (
        location.latitude <= bounds.north &&
        location.latitude >= bounds.south &&
        location.longitude <= bounds.east &&
        location.longitude >= bounds.west
      );
    });
  }

  async deleteLocationByNotionId(notionId: string): Promise<boolean> {
    const locationId = this.notionIdMap.get(notionId);
    if (locationId && this.locations.has(locationId)) {
      this.locations.delete(locationId);
      this.notionIdMap.delete(notionId);
      return true;
    }
    return false;
  }

  async searchLocations(query: string): Promise<Location[]> {
    const lowercaseQuery = query.toLowerCase();
    
    return Array.from(this.locations.values()).filter(location => {
      return (
        location.name.toLowerCase().includes(lowercaseQuery) ||
        location.description.toLowerCase().includes(lowercaseQuery) ||
        location.type.toLowerCase().includes(lowercaseQuery) ||
        location.subtype.toLowerCase().includes(lowercaseQuery) ||
        location.address.toLowerCase().includes(lowercaseQuery)
      );
    });
  }

  async getPostitNotes(locationId: number): Promise<PostitNote[]> {
    return Array.from(this.postitNotes.values())
      .filter(n => n.locationId === locationId)
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  }

  async getAllPostitNotes(): Promise<PostitNote[]> {
    return Array.from(this.postitNotes.values());
  }

  async createPostitNote(note: InsertPostitNote): Promise<PostitNote> {
    const id = this.postitNoteId++;
    const created: PostitNote = {
      ...note,
      id,
      authorName: note.authorName ?? null,
      imageUrl: note.imageUrl ?? null,
      color: note.color ?? "#FFEB3B",
      positionX: note.positionX ?? 0,
      positionY: note.positionY ?? 0,
      createdAt: new Date(),
    };
    this.postitNotes.set(id, created);
    return created;
  }

  async deletePostitNote(id: number): Promise<boolean> {
    return this.postitNotes.delete(id);
  }

  async getAllCommunityPins(): Promise<CommunityPin[]> {
    return Array.from(this.communityPinsMap.values())
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  }

  async getCommunityPin(id: number): Promise<CommunityPin | undefined> {
    return this.communityPinsMap.get(id);
  }

  async createCommunityPin(pin: InsertCommunityPin): Promise<CommunityPin> {
    const id = this.communityPinId++;
    const created: CommunityPin = {
      ...pin,
      id,
      authorName: pin.authorName ?? null,
      imageUrl: pin.imageUrl ?? null,
      promoted: false,
      createdAt: new Date(),
    };
    this.communityPinsMap.set(id, created);
    return created;
  }

  async promoteCommunityPin(id: number): Promise<CommunityPin | undefined> {
    const pin = this.communityPinsMap.get(id);
    if (!pin) return undefined;
    pin.promoted = true;
    return pin;
  }

  async deleteCommunityPin(id: number): Promise<boolean> {
    return this.communityPinsMap.delete(id);
  }

  async getRecentActivity(limit: number = 50) {
    const allNotes = Array.from(this.postitNotes.values());
    const allPins = Array.from(this.communityPinsMap.values());

    const activities = [
      ...allNotes.map(n => ({
        activityType: (n.type === "photo" ? "photo" : "note") as "note" | "photo",
        id: n.id,
        message: n.message,
        authorName: n.authorName,
        imageUrl: n.imageUrl,
        createdAt: new Date(n.createdAt),
        locationId: n.locationId,
        locationName: this.locations.get(n.locationId)?.name || "Unknown",
        color: n.color,
      })),
      ...allPins.map(p => ({
        activityType: "pin" as const,
        id: p.id,
        message: p.message,
        authorName: p.authorName,
        imageUrl: p.imageUrl,
        createdAt: new Date(p.createdAt),
        placeName: p.placeName,
      })),
    ];

    activities.sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
    return activities.slice(0, limit);
  }
}

export const storage = process.env.DATABASE_URL ? new DatabaseStorage() : new MemStorage();
