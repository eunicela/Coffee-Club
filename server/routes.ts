import type { Express, Request } from "express";
import { createServer, type Server } from "http";
import crypto from "crypto";
import { storage } from "./storage";
import { notionScheduler } from "./scheduler";
import fs from "fs";
import path from "path";
import multer from "multer";
import { insertLocationSchema, insertSuggestionSchema, insertPostitNoteSchema, insertCommunityPinSchema, type Location } from "@shared/schema";
import { getNotionClient, NOTION_PAGE_ID } from "./notion";
import { geocodingService } from "./geocoding";

const adminTokens = new Set<string>();

function isAdmin(req: Request): boolean {
  const auth = req.headers.authorization;
  if (!auth || !auth.startsWith("Bearer ")) return false;
  return adminTokens.has(auth.slice(7));
}

const uploadsDir = path.join(process.cwd(), "data", "uploads");
if (!fs.existsSync(uploadsDir)) fs.mkdirSync(uploadsDir, { recursive: true });

const upload = multer({
  storage: multer.diskStorage({
    destination: (_req, _file, cb) => cb(null, uploadsDir),
    filename: (_req, file, cb) => {
      const uniqueSuffix = Date.now() + "-" + Math.round(Math.random() * 1e9);
      const ext = path.extname(file.originalname);
      cb(null, uniqueSuffix + ext);
    },
  }),
  limits: { fileSize: 10 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    if (file.mimetype.startsWith("image/")) {
      cb(null, true);
    } else {
      cb(new Error("Only image files are allowed"));
    }
  },
});

export async function registerRoutes(app: Express): Promise<Server> {
  app.post("/api/admin/login", (req, res) => {
    const { password } = req.body;
    const adminPassword = process.env.ADMIN_PASSWORD;
    if (!adminPassword) return res.status(500).json({ error: "Admin not configured" });
    if (password !== adminPassword) return res.status(401).json({ error: "Invalid password" });
    const token = crypto.randomBytes(32).toString("hex");
    adminTokens.add(token);
    res.json({ token });
  });

  app.post("/api/admin/logout", (req, res) => {
    const auth = req.headers.authorization;
    if (auth?.startsWith("Bearer ")) adminTokens.delete(auth.slice(7));
    res.json({ message: "Logged out" });
  });

  app.get("/api/admin/check", (req, res) => {
    res.json({ isAdmin: isAdmin(req) });
  });

  app.post("/api/admin/cleanup-orphaned-notes", async (req, res) => {
    if (process.env.NODE_ENV !== "development" && !isAdmin(req)) {
      return res.status(403).json({ error: "Admin access required" });
    }
    try {
      const allNotes = await storage.getAllPostitNotes();
      const allLocations = await storage.getAllLocations();
      const locationIds = new Set(allLocations.map(l => l.id));
      let deleted = 0;
      for (const note of allNotes) {
        if (!locationIds.has(note.locationId)) {
          await storage.deletePostitNote(note.id);
          deleted++;
        }
      }
      res.json({ message: `Deleted ${deleted} orphaned notes` });
    } catch (error) {
      console.error("Error cleaning orphaned notes:", error);
      res.status(500).json({ error: "Failed to clean orphaned notes" });
    }
  });

  // Get all locations
  app.get("/api/locations", async (req, res) => {
    try {
      const locations = await storage.getAllLocations();
      const cleaned = locations.map(({ originalPhoto, originalPhotos, originalPostcardImage, originalPostcardImages, ...rest }) => rest);
      res.json(cleaned);
    } catch (error) {
      console.error("Error fetching locations:", error);
      res.status(500).json({ error: "Failed to fetch locations" });
    }
  });

  // Get locations within bounds
  app.get("/api/locations/bounds", async (req, res) => {
    try {
      const { north, south, east, west } = req.query;
      
      if (!north || !south || !east || !west) {
        return res.status(400).json({ error: "Missing bounds parameters" });
      }

      const bounds = {
        north: parseFloat(north as string),
        south: parseFloat(south as string),
        east: parseFloat(east as string),
        west: parseFloat(west as string),
      };

      const locations = await storage.getLocationsInBounds(bounds);
      const cleaned = locations.map(({ originalPhoto, originalPhotos, originalPostcardImage, originalPostcardImages, ...rest }) => rest);
      res.json(cleaned);
    } catch (error) {
      console.error("Error fetching locations in bounds:", error);
      res.status(500).json({ error: "Failed to fetch locations" });
    }
  });

  // Search locations
  app.get("/api/locations/search", async (req, res) => {
    try {
      const { q } = req.query;
      
      if (!q || typeof q !== "string") {
        return res.status(400).json({ error: "Missing search query" });
      }

      const locations = await storage.searchLocations(q);
      const cleaned = locations.map(({ originalPhoto, originalPhotos, originalPostcardImage, originalPostcardImages, ...rest }) => rest);
      res.json(cleaned);
    } catch (error) {
      console.error("Error searching locations:", error);
      res.status(500).json({ error: "Failed to search locations" });
    }
  });

  // Manual sync trigger (scheduler runs automatically daily)
  app.post("/api/sync-notion", async (req, res) => {
    if (process.env.NODE_ENV !== "development" && !isAdmin(req)) {
      return res.status(403).json({ error: "Admin access required" });
    }
    try {
      const result = await notionScheduler.triggerSync();
      res.json({
        message: `Successfully synced ${result.syncedCount} locations from Notion`,
        ...result,
      });
    } catch (error) {
      console.error("Error syncing from Notion:", error);
      if (error instanceof Error && error.message.includes("Unauthorized")) {
        res.status(401).json({ 
          error: "Notion authentication failed. Please check your NOTION_INTEGRATION_SECRET and ensure the integration has access to your page." 
        });
      } else {
        res.status(500).json({ 
          error: "Failed to sync from Notion: " + (error instanceof Error ? error.message : "Unknown error")
        });
      }
    }
  });

  app.post("/api/suggestions", async (req, res) => {
    try {
      const parsed = insertSuggestionSchema.parse(req.body);
      const suggestionsFile = path.join(process.cwd(), "data", "suggestions.json");
      const dataDir = path.join(process.cwd(), "data");
      if (!fs.existsSync(dataDir)) fs.mkdirSync(dataDir, { recursive: true });

      let existing: any[] = [];
      if (fs.existsSync(suggestionsFile)) {
        existing = JSON.parse(fs.readFileSync(suggestionsFile, "utf-8"));
      }
      existing.push({
        cafeName: parsed.cafeName,
        description: parsed.description || null,
        createdAt: new Date().toISOString(),
      });
      fs.writeFileSync(suggestionsFile, JSON.stringify(existing, null, 2));
      res.json({ message: "Suggestion submitted!" });
    } catch (error) {
      console.error("Error submitting suggestion:", error);
      res.status(400).json({ error: "Failed to submit suggestion" });
    }
  });

  app.post("/api/setup-notion-tags", async (req, res) => {
    try {
      const notion = await getNotionClient();
      const notionId = process.env.NOTION_PAGE_URL!.match(/([a-f0-9]{32})/)?.[1];
      if (!notionId) throw new Error("Invalid NOTION_PAGE_URL");

      let databaseId: string;
      try {
        await notion.databases.retrieve({ database_id: notionId });
        databaseId = notionId;
      } catch {
        const response = await notion.blocks.children.list({ block_id: notionId });
        const dbBlock = response.results.find((b: any) => b.type === "child_database");
        if (!dbBlock) throw new Error("No database found");
        databaseId = dbBlock.id;
      }

      const properties: Record<string, any> = {
        "Wifi": { checkbox: {} },
        "Sockets": { checkbox: {} },
        "Tables & Seats": { checkbox: {} },
        "Outdoor Seating": { checkbox: {} },
        "Music": { checkbox: {} },
        "Aesthetic": { checkbox: {} },
        "Social": { checkbox: {} },
        "Work": { checkbox: {} },
        "Reading": { checkbox: {} },
        "Early Bird": { checkbox: {} },
        "Closes Late": { checkbox: {} },
        "Weekend Hours": { checkbox: {} },
        "Notes": { rich_text: {} },
        "Postcard Image": { files: {} },
      };

      await notion.databases.update({
        database_id: databaseId,
        properties,
      });

      const dbInfo = await notion.databases.retrieve({ database_id: databaseId });
      const existingProps = Object.keys((dbInfo as any).properties || {});
      const toRemove = ["Environment", "24/7", "Meals", "Pastries", "Late Night"];
      const removeProps: Record<string, null> = {};
      for (const name of toRemove) {
        if (existingProps.includes(name)) {
          removeProps[name] = null;
        }
      }
      if (Object.keys(removeProps).length > 0) {
        await notion.databases.update({
          database_id: databaseId,
          properties: removeProps,
        });
      }

      res.json({ message: "Successfully added all tag properties to Notion database" });
    } catch (error) {
      console.error("Error setting up Notion tags:", error);
      res.status(500).json({ error: "Failed to set up Notion tags: " + (error instanceof Error ? error.message : "Unknown error") });
    }
  });

  app.use("/uploads", async (req, res, next) => {
    const requestedPath = path.normalize(req.path).replace(/^(\.\.(\/|\\|$))+/, '');
    const filePath = path.join(uploadsDir, requestedPath);
    if (!filePath.startsWith(uploadsDir)) {
      return res.status(403).json({ error: "Access denied" });
    }
    if (fs.existsSync(filePath)) {
      return res.sendFile(filePath);
    }

    try {
      const { pool } = await import("./db");
      if (!pool) return res.status(404).json({ error: "File not found" });

      const uploadPath = `/uploads/${path.basename(requestedPath)}`;

      let result = await pool.query(
        `SELECT image_data FROM postit_notes WHERE image_url = $1 AND image_data IS NOT NULL LIMIT 1`,
        [uploadPath]
      );
      if (result.rows.length === 0) {
        result = await pool.query(
          `SELECT image_data FROM community_pins WHERE image_url = $1 AND image_data IS NOT NULL LIMIT 1`,
          [uploadPath]
        );
      }

      if (result.rows.length === 0) {
        return res.status(404).json({ error: "File not found" });
      }

      const dataUri = result.rows[0].image_data as string;
      const matches = dataUri.match(/^data:([^;]+);base64,(.+)$/);
      if (!matches) return res.status(404).json({ error: "File not found" });

      const contentType = matches[1];
      const buffer = Buffer.from(matches[2], "base64");

      if (!fs.existsSync(uploadsDir)) fs.mkdirSync(uploadsDir, { recursive: true });
      fs.writeFileSync(filePath, buffer);

      res.setHeader("Content-Type", contentType);
      res.setHeader("Cache-Control", "public, max-age=2592000");
      res.send(buffer);
    } catch (error) {
      console.error("Upload proxy error:", error);
      res.status(404).json({ error: "File not found" });
    }
  });

  app.get("/api/postit-notes/:locationId", async (req, res) => {
    try {
      const locationId = parseInt(req.params.locationId);
      if (isNaN(locationId)) return res.status(400).json({ error: "Invalid location ID" });
      const notes = await storage.getPostitNotes(locationId);
      const cleaned = notes.map(({ imageData, ...rest }) => rest);
      res.json(cleaned);
    } catch (error) {
      console.error("Error fetching postit notes:", error);
      res.status(500).json({ error: "Failed to fetch notes" });
    }
  });

  app.post("/api/postit-notes", upload.single("image"), async (req, res) => {
    try {
      const imageUrl = req.file ? `/uploads/${req.file.filename}` : null;
      let imageData: string | null = null;
      if (req.file) {
        const fileBuffer = fs.readFileSync(req.file.path);
        imageData = `data:${req.file.mimetype};base64,${fileBuffer.toString("base64")}`;
      }
      const noteType = req.body.type === "photo" ? "photo" : "note";
      const message = (req.body.message || "").slice(0, 120);
      const noteData = {
        locationId: parseInt(req.body.locationId),
        type: noteType,
        message,
        authorName: req.body.authorName || null,
        color: noteType === "photo" ? "#FFFFFF" : (req.body.color || "#FFF9C4"),
        positionX: parseFloat(req.body.positionX) || 0,
        positionY: parseFloat(req.body.positionY) || 0,
        imageUrl,
        imageData,
      };
      const parsed = insertPostitNoteSchema.parse(noteData);
      const note = await storage.createPostitNote(parsed);
      const { imageData: _, ...noteWithoutData } = note;
      res.json(noteWithoutData);
    } catch (error) {
      console.error("Error creating postit note:", error);
      res.status(400).json({ error: "Failed to create note" });
    }
  });

  app.delete("/api/postit-notes/:id", async (req, res) => {
    try {
      if (process.env.NODE_ENV !== "development" && !isAdmin(req)) {
        return res.status(403).json({ error: "Admin access required" });
      }
      const id = parseInt(req.params.id);
      if (isNaN(id)) return res.status(400).json({ error: "Invalid note ID" });
      const deleted = await storage.deletePostitNote(id);
      if (!deleted) return res.status(404).json({ error: "Note not found" });
      res.json({ message: "Note deleted" });
    } catch (error) {
      console.error("Error deleting postit note:", error);
      res.status(500).json({ error: "Failed to delete note" });
    }
  });

  app.get("/api/recent-activity", async (req, res) => {
    try {
      const parsed = parseInt(req.query.limit as string);
      const limit = Math.min(Math.max(isNaN(parsed) ? 50 : parsed, 1), 100);
      const activities = await storage.getRecentActivity(limit);
      res.json(activities);
    } catch (error) {
      console.error("Error fetching recent activity:", error);
      res.status(500).json({ error: "Failed to fetch recent activity" });
    }
  });

  app.get("/api/community-pins", async (req, res) => {
    try {
      const pins = await storage.getAllCommunityPins();
      const cleaned = pins.map(({ imageData, ...rest }) => rest);
      res.json(cleaned);
    } catch (error) {
      console.error("Error fetching community pins:", error);
      res.status(500).json({ error: "Failed to fetch pins" });
    }
  });

  app.post("/api/community-pins", upload.single("image"), async (req, res) => {
    try {
      const address = (req.body.address || "").trim();
      const placeName = (req.body.placeName || "").trim();
      const message = (req.body.message || "").trim();

      if (!placeName) {
        return res.status(400).json({ error: "Place name is required" });
      }
      if (!address) {
        return res.status(400).json({ error: "Address is required" });
      }
      if (!message) {
        return res.status(400).json({ error: "A message is required" });
      }

      const geocoded = await geocodingService.geocodeAddress(address);
      if (!geocoded) {
        return res.status(400).json({ error: "Could not find that address. Please try a more specific address." });
      }

      const imageUrl = req.file ? `/uploads/${req.file.filename}` : null;
      let imageData: string | null = null;
      if (req.file) {
        const fileBuffer = fs.readFileSync(req.file.path);
        imageData = `data:${req.file.mimetype};base64,${fileBuffer.toString("base64")}`;
      }
      const pinData = {
        latitude: geocoded.latitude,
        longitude: geocoded.longitude,
        placeName,
        address,
        message,
        authorName: (req.body.authorName || "").trim() || null,
        imageUrl,
        imageData,
      };
      const parsed = insertCommunityPinSchema.parse(pinData);
      const pin = await storage.createCommunityPin(parsed);
      const { imageData: _, ...pinWithoutData } = pin;
      res.json(pinWithoutData);
    } catch (error) {
      console.error("Error creating community pin:", error);
      res.status(400).json({ error: "Failed to create pin" });
    }
  });

  app.post("/api/community-pins/:id/promote", async (req, res) => {
    try {
      if (process.env.NODE_ENV !== "development" && !isAdmin(req)) {
        return res.status(403).json({ error: "Admin access required" });
      }
      const id = parseInt(req.params.id);
      if (isNaN(id)) return res.status(400).json({ error: "Invalid pin ID" });

      const pin = await storage.getCommunityPin(id);
      if (!pin) return res.status(404).json({ error: "Pin not found" });
      if (pin.promoted) return res.status(409).json({ error: "Pin has already been promoted" });

      const { name, address, description, type, subtype, tags } = req.body;
      if (!name || !address || !type) {
        return res.status(400).json({ error: "Missing required fields: name, address, type" });
      }

      const notion = await getNotionClient();
      const notionPageUrl = process.env.NOTION_PAGE_URL;
      if (!notionPageUrl) {
        return res.status(500).json({ error: "Notion not configured" });
      }

      const notionId = notionPageUrl.match(/([a-f0-9]{32})/)?.[1];
      if (!notionId) {
        return res.status(500).json({ error: "Invalid NOTION_PAGE_URL" });
      }

      let databaseId: string;
      try {
        await notion.databases.retrieve({ database_id: notionId });
        databaseId = notionId;
      } catch {
        const response = await notion.blocks.children.list({ block_id: notionId });
        const dbBlock = response.results.find((b: any) => b.type === "child_database");
        if (!dbBlock) return res.status(500).json({ error: "No Notion database found" });
        databaseId = dbBlock.id;
      }

      const dbInfo = await notion.databases.retrieve({ database_id: databaseId }) as any;
      const dbProps = Object.keys(dbInfo.properties || {});
      const hasProperty = (name: string) => dbProps.includes(name);

      const notionProperties: Record<string, any> = {
        Name: { title: [{ text: { content: name } }] },
      };

      if (description) {
        if (hasProperty("Description")) {
          notionProperties["Description"] = { rich_text: [{ text: { content: description } }] };
        } else if (hasProperty("Notes")) {
          notionProperties["Notes"] = { rich_text: [{ text: { content: description } }] };
        }
      }

      if (hasProperty("Address")) {
        notionProperties["Address"] = { rich_text: [{ text: { content: address } }] };
      }

      if (hasProperty("Type")) {
        notionProperties["Type"] = { select: { name: type } };
      }

      if (subtype) {
        if (hasProperty("Subtype") && dbInfo.properties["Subtype"]?.type === "select") {
          notionProperties["Subtype"] = { select: { name: subtype } };
        } else if (hasProperty("Subtype")) {
          notionProperties["Subtype"] = { rich_text: [{ text: { content: subtype } }] };
        }
      }

      if (tags) {
        const checkboxTags: Record<string, string> = {
          wifi: "Wifi", sockets: "Sockets", tablesSeats: "Tables & Seats",
          outdoorSeating: "Outdoor Seating", music: "Music", aesthetic: "Aesthetic",
          social: "Social", work: "Work", reading: "Reading",
          earlyBird: "Early Bird", lateNight: "Closes Late", weekendHours: "Weekend Hours",
        };
        for (const [key, propName] of Object.entries(checkboxTags)) {
          if (tags[key] && hasProperty(propName)) {
            notionProperties[propName] = { checkbox: true };
          }
        }
      }

      const createdPage = await notion.pages.create({
        parent: { database_id: databaseId },
        properties: notionProperties,
      });

      const syncResult = await notionScheduler.triggerSync();
      console.log(`Post-promote sync: ${syncResult.syncedCount} locations synced`);

      let newLocation = await storage.getLocationByNotionId(createdPage.id);
      if (!newLocation) {
        for (let attempt = 0; attempt < 3; attempt++) {
          await new Promise(resolve => setTimeout(resolve, 1000));
          await notionScheduler.triggerSync();
          newLocation = await storage.getLocationByNotionId(createdPage.id);
          if (newLocation) break;
        }
      }

      if (!newLocation) {
        return res.status(500).json({ error: "Notion row was created but sync failed to import the location. Please try syncing manually." });
      }

      const recommendationNote = `Originally recommended by ${pin.authorName || "Anonymous"}: "${pin.message}"`;
      await storage.createPostitNote({
        locationId: newLocation.id,
        type: "note",
        message: recommendationNote,
        authorName: pin.authorName || "Community",
        color: "#E8F5E9",
        positionX: 100,
        positionY: 150,
        imageUrl: null,
        imageData: null,
      });

      await storage.deleteCommunityPin(id);

      const { imageData: _, ...pinWithoutData } = pin;
      res.json({ ...pinWithoutData, promoted: true, notionPageId: createdPage.id });
    } catch (error) {
      console.error("Error promoting community pin:", error);
      res.status(500).json({ error: "Failed to promote pin" });
    }
  });

  app.delete("/api/community-pins/:id", async (req, res) => {
    try {
      if (process.env.NODE_ENV !== "development" && !isAdmin(req)) {
        return res.status(403).json({ error: "Admin access required" });
      }
      const id = parseInt(req.params.id);
      if (isNaN(id)) return res.status(400).json({ error: "Invalid pin ID" });
      const deleted = await storage.deleteCommunityPin(id);
      if (!deleted) return res.status(404).json({ error: "Pin not found" });
      res.json({ message: "Pin deleted" });
    } catch (error) {
      console.error("Error deleting community pin:", error);
      res.status(500).json({ error: "Failed to delete pin" });
    }
  });

  const httpServer = createServer(app);
  return httpServer;
}
