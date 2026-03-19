import express, { type Request, Response, NextFunction } from "express";
import path from "path";
import { registerRoutes } from "./routes";
import { setupVite, serveStatic, log } from "./vite";
import { notionScheduler } from "./scheduler";
import { pool } from "./db";

const app = express();
app.use(express.json());
app.use(express.urlencoded({ extended: false }));

app.use("/cached-images", async (req, res, next) => {
  const cacheDir = path.join(process.cwd(), "data", "cached-images");
  const requestedFile = path.normalize(req.path).replace(/^(\.\.(\/|\\|$))+/, '');
  const filePath = path.join(cacheDir, requestedFile);

  if (!filePath.startsWith(cacheDir)) {
    return res.status(403).end();
  }

  const fs = await import("fs");
  if (fs.existsSync(filePath) && fs.statSync(filePath).size > 0) {
    res.setHeader("Cache-Control", "public, max-age=2592000, immutable");
    return res.sendFile(filePath);
  }

  try {
    const { pool: dbPool } = await import("./db");
    if (!dbPool) return res.status(404).end();

    const filename = path.basename(requestedFile);
    const cachedPath = `/cached-images/${filename}`;

    const result = await dbPool.query(
      `SELECT original_photo, original_photos, original_postcard_image, original_postcard_images,
              photo, photos, postcard_image, postcard_images
       FROM locations
       WHERE photo = $1 OR postcard_image = $1 OR $1 = ANY(photos) OR $1 = ANY(postcard_images)
       LIMIT 1`,
      [cachedPath]
    );

    if (result.rows.length === 0) return res.status(404).end();

    const row = result.rows[0];
    let originalUrl: string | null = null;

    if (row.photo === cachedPath && row.original_photo) {
      originalUrl = row.original_photo;
    } else if (row.postcard_image === cachedPath && row.original_postcard_image) {
      originalUrl = row.original_postcard_image;
    } else if (row.photos && row.original_photos) {
      const idx = row.photos.indexOf(cachedPath);
      if (idx >= 0 && row.original_photos[idx]) originalUrl = row.original_photos[idx];
    }
    if (!originalUrl && row.postcard_images && row.original_postcard_images) {
      const idx = row.postcard_images.indexOf(cachedPath);
      if (idx >= 0 && row.original_postcard_images[idx]) originalUrl = row.original_postcard_images[idx];
    }

    if (!originalUrl) return res.status(404).end();

    const response = await fetch(originalUrl, { signal: AbortSignal.timeout(15000) });
    if (!response.ok) return res.status(404).end();

    const buffer = Buffer.from(await response.arrayBuffer());

    if (!fs.existsSync(cacheDir)) fs.mkdirSync(cacheDir, { recursive: true });
    fs.writeFileSync(filePath, buffer);

    const contentType = response.headers.get("content-type") || "image/jpeg";
    res.setHeader("Content-Type", contentType);
    res.setHeader("Cache-Control", "public, max-age=2592000, immutable");
    res.send(buffer);
  } catch (error) {
    console.error("Image proxy error:", error);
    res.status(404).end();
  }
});

app.use((req, res, next) => {
  const start = Date.now();
  const path = req.path;
  let capturedJsonResponse: Record<string, any> | undefined = undefined;

  const originalResJson = res.json;
  res.json = function (bodyJson, ...args) {
    capturedJsonResponse = bodyJson;
    return originalResJson.apply(res, [bodyJson, ...args]);
  };

  res.on("finish", () => {
    const duration = Date.now() - start;
    if (path.startsWith("/api")) {
      let logLine = `${req.method} ${path} ${res.statusCode} in ${duration}ms`;
      if (capturedJsonResponse) {
        logLine += ` :: ${JSON.stringify(capturedJsonResponse)}`;
      }

      if (logLine.length > 80) {
        logLine = logLine.slice(0, 79) + "…";
      }

      log(logLine);
    }
  });

  next();
});

(async () => {
  const server = await registerRoutes(app);

  app.use((err: any, _req: Request, res: Response, _next: NextFunction) => {
    const status = err.status || err.statusCode || 500;
    const message = err.message || "Internal Server Error";

    res.status(status).json({ message });
    throw err;
  });

  if (app.get("env") === "development") {
    await setupVite(app, server);
  } else {
    serveStatic(app);
  }

  const port = 5000;
  server.listen({
    port,
    host: "0.0.0.0",
    reusePort: true,
  }, () => {
    log(`serving on port ${port}`);

    (async () => {
      if (pool) {
        try {
          await pool.query(`CREATE TABLE IF NOT EXISTS locations (
            id SERIAL PRIMARY KEY,
            notion_id TEXT NOT NULL UNIQUE,
            name TEXT NOT NULL,
            description TEXT NOT NULL,
            price INTEGER NOT NULL,
            photo TEXT,
            photos TEXT[],
            notes TEXT,
            postcard_image TEXT,
            postcard_images TEXT[],
            address TEXT NOT NULL,
            type TEXT NOT NULL,
            subtype TEXT NOT NULL,
            last_visited TEXT,
            latitude REAL,
            longitude REAL,
            has_wifi BOOLEAN DEFAULT false,
            has_sockets BOOLEAN DEFAULT false,
            has_tables_seats BOOLEAN DEFAULT false,
            has_music BOOLEAN DEFAULT false,
            has_environment BOOLEAN DEFAULT false,
            has_aesthetic BOOLEAN DEFAULT false,
            has_social BOOLEAN DEFAULT false,
            has_work BOOLEAN DEFAULT false,
            has_reading BOOLEAN DEFAULT false,
            has_outdoor_seating BOOLEAN DEFAULT false,
            has_early_bird BOOLEAN DEFAULT false,
            has_late_night BOOLEAN DEFAULT false,
            has_weekend_hours BOOLEAN DEFAULT false,
            has_24_7 BOOLEAN DEFAULT false,
            created_at TIMESTAMP DEFAULT NOW() NOT NULL,
            updated_at TIMESTAMP DEFAULT NOW() NOT NULL
          )`);
          await pool.query(`ALTER TABLE locations 
            DROP COLUMN IF EXISTS has_meals,
            DROP COLUMN IF EXISTS has_pastries`);
          await pool.query(`CREATE TABLE IF NOT EXISTS suggestions (
            id SERIAL PRIMARY KEY,
            cafe_name TEXT NOT NULL,
            description TEXT,
            created_at TIMESTAMP DEFAULT NOW() NOT NULL
          )`);
          await pool.query(`ALTER TABLE postit_notes ADD COLUMN IF NOT EXISTS type TEXT NOT NULL DEFAULT 'note'`);
          await pool.query(`ALTER TABLE locations ADD COLUMN IF NOT EXISTS original_photo TEXT`);
          await pool.query(`ALTER TABLE locations ADD COLUMN IF NOT EXISTS original_photos TEXT[]`);
          await pool.query(`ALTER TABLE locations ADD COLUMN IF NOT EXISTS original_postcard_image TEXT`);
          await pool.query(`ALTER TABLE locations ADD COLUMN IF NOT EXISTS original_postcard_images TEXT[]`);
          await pool.query(`ALTER TABLE postit_notes ADD COLUMN IF NOT EXISTS image_data TEXT`);
          await pool.query(`ALTER TABLE community_pins ADD COLUMN IF NOT EXISTS image_data TEXT`);
          await pool.query(`UPDATE community_pins SET latitude = 37.79025, longitude = -122.40340 WHERE place_name = 'Corgi Cafe' AND address = '9 Claude Lane' AND latitude > 40`);
          await pool.query(`UPDATE postit_notes SET position_x = LEAST(GREATEST(position_x, 10), 400), position_y = LEAST(GREATEST(position_y, 10), 300) WHERE position_x < 0 OR position_y < 0 OR position_x > 600 OR position_y > 500`);
          log("Database migration: tables and columns ensured");

          const uploadsPath = path.join(process.cwd(), "data", "uploads");
          const { default: fsSync } = await import("fs");
          const notesToBackfill = await pool.query(
            `SELECT id, image_url FROM postit_notes WHERE image_url IS NOT NULL AND image_data IS NULL`
          );
          for (const row of notesToBackfill.rows) {
            const filePath = path.join(uploadsPath, path.basename(row.image_url));
            if (fsSync.existsSync(filePath)) {
              const buffer = fsSync.readFileSync(filePath);
              const ext = path.extname(filePath).slice(1) || "jpeg";
              const mime = ext === "jpg" ? "image/jpeg" : `image/${ext}`;
              await pool.query(`UPDATE postit_notes SET image_data = $1 WHERE id = $2`,
                [`data:${mime};base64,${buffer.toString("base64")}`, row.id]);
              log(`Backfilled image data for postit note ${row.id}`);
            }
          }
          const pinsToBackfill = await pool.query(
            `SELECT id, image_url FROM community_pins WHERE image_url IS NOT NULL AND image_data IS NULL`
          );
          for (const row of pinsToBackfill.rows) {
            const filePath = path.join(uploadsPath, path.basename(row.image_url));
            if (fsSync.existsSync(filePath)) {
              const buffer = fsSync.readFileSync(filePath);
              const ext = path.extname(filePath).slice(1) || "jpeg";
              const mime = ext === "jpg" ? "image/jpeg" : `image/${ext}`;
              await pool.query(`UPDATE community_pins SET image_data = $1 WHERE id = $2`,
                [`data:${mime};base64,${buffer.toString("base64")}`, row.id]);
              log(`Backfilled image data for community pin ${row.id}`);
            }
          }
        } catch (err: any) {
          log("Database migration warning: " + err.message);
        }
      }

      notionScheduler.start();
    })();
  });
})();
