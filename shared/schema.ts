import { pgTable, text, serial, integer, real, timestamp, boolean } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod";

export const locations = pgTable("locations", {
  id: serial("id").primaryKey(),
  notionId: text("notion_id").notNull().unique(),
  name: text("name").notNull(),
  description: text("description").notNull(),
  price: integer("price").notNull(), // 1-3 scale
  photo: text("photo"),
  photos: text("photos").array(),
  notes: text("notes"),
  postcardImage: text("postcard_image"),
  postcardImages: text("postcard_images").array(),
  originalPhoto: text("original_photo"),
  originalPhotos: text("original_photos").array(),
  originalPostcardImage: text("original_postcard_image"),
  originalPostcardImages: text("original_postcard_images").array(),
  address: text("address").notNull(),
  type: text("type").notNull(),
  subtype: text("subtype").notNull(),
  lastVisited: text("last_visited"), // ISO date string
  latitude: real("latitude"),
  longitude: real("longitude"),
  hasWifi: boolean("has_wifi").default(false),
  hasSockets: boolean("has_sockets").default(false),
  hasTablesSeats: boolean("has_tables_seats").default(false),
  hasMusic: boolean("has_music").default(false),
  hasEnvironment: boolean("has_environment").default(false),
  hasAesthetic: boolean("has_aesthetic").default(false),
  hasSocial: boolean("has_social").default(false),
  hasWork: boolean("has_work").default(false),
  hasReading: boolean("has_reading").default(false),
  hasOutdoorSeating: boolean("has_outdoor_seating").default(false),
  hasEarlyBird: boolean("has_early_bird").default(false),
  hasLateNight: boolean("has_late_night").default(false),
  hasWeekendHours: boolean("has_weekend_hours").default(false),
  has24_7: boolean("has_24_7").default(false),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

export const insertLocationSchema = createInsertSchema(locations).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export type InsertLocation = z.infer<typeof insertLocationSchema>;
export type Location = typeof locations.$inferSelect;

export const suggestions = pgTable("suggestions", {
  id: serial("id").primaryKey(),
  cafeName: text("cafe_name").notNull(),
  description: text("description"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const insertSuggestionSchema = createInsertSchema(suggestions).omit({
  id: true,
  createdAt: true,
});

export type InsertSuggestion = z.infer<typeof insertSuggestionSchema>;
export type Suggestion = typeof suggestions.$inferSelect;

export const postitNotes = pgTable("postit_notes", {
  id: serial("id").primaryKey(),
  locationId: integer("location_id").notNull(),
  type: text("type").notNull().default("note"),
  authorName: text("author_name"),
  message: text("message").notNull(),
  imageUrl: text("image_url"),
  imageData: text("image_data"),
  color: text("color").notNull().default("#FFEB3B"),
  positionX: real("position_x").notNull().default(0),
  positionY: real("position_y").notNull().default(0),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const insertPostitNoteSchema = createInsertSchema(postitNotes).omit({
  id: true,
  createdAt: true,
});

export type InsertPostitNote = z.infer<typeof insertPostitNoteSchema>;
export type PostitNote = typeof postitNotes.$inferSelect;

export const communityPins = pgTable("community_pins", {
  id: serial("id").primaryKey(),
  latitude: real("latitude").notNull(),
  longitude: real("longitude").notNull(),
  placeName: text("place_name").notNull(),
  address: text("address").notNull(),
  message: text("message").notNull(),
  authorName: text("author_name"),
  imageUrl: text("image_url"),
  imageData: text("image_data"),
  promoted: boolean("promoted").default(false),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const insertCommunityPinSchema = createInsertSchema(communityPins).omit({
  id: true,
  promoted: true,
  createdAt: true,
});

export type InsertCommunityPin = z.infer<typeof insertCommunityPinSchema>;
export type CommunityPin = typeof communityPins.$inferSelect;

export const users = pgTable("users", {
  id: serial("id").primaryKey(),
  username: text("username").notNull().unique(),
  password: text("password").notNull(),
});

export const insertUserSchema = createInsertSchema(users).pick({
  username: true,
  password: true,
});

export type InsertUser = z.infer<typeof insertUserSchema>;
export type User = typeof users.$inferSelect;
