# Coffee Club - San Francisco Cafe Recommendations

## Overview

This is a full-stack web application that showcases curated cafe recommendations for San Francisco. The app features an interactive map interface with location markers, a searchable sidebar with tag-based filtering, and automatic data synchronization from Notion databases. Built with modern web technologies, it provides a seamless experience for discovering and exploring SF cafes with detailed information, photos, pricing, and filterable tags.

## User Preferences

Preferred communication style: Simple, everyday language.

## System Architecture

### Frontend Architecture
- **Framework**: React 18 with TypeScript
- **Build Tool**: Vite for fast development and optimized builds
- **Styling**: Tailwind CSS with shadcn/ui component library
- **State Management**: TanStack Query for server state management
- **Routing**: Wouter for lightweight client-side routing
- **Map Integration**: Native Leaflet API for markers/popups (react-leaflet for map container and tile layer only)
- **Theme System**: Custom theme provider with light/dark mode support

### Backend Architecture
- **Runtime**: Node.js with Express.js server
- **Language**: TypeScript with ES modules
- **Database ORM**: Drizzle ORM with PostgreSQL
- **Database Provider**: Neon serverless PostgreSQL
- **External APIs**: Notion API (Internal Integration with API key) for content management, Nominatim for geocoding
- **Session Management**: connect-pg-simple for PostgreSQL session storage

### Database Schema
- **locations table**: Stores location data with fields for name, description, price, photo, address, type, subtype, coordinates, timestamps, and boolean tag columns (hasWifi, hasSockets, hasTablesSeats, hasMusic, hasEnvironment, hasAesthetic, hasOutdoorSeating, hasEarlyBird, hasLateNight, hasWeekendHours, has24_7)
- **users table**: Basic user authentication structure
- Schema validation using Drizzle-Zod for type-safe operations

## Key Components

### Data Management
- **Notion Integration**: Automated synchronization from Notion databases containing location data
- **Geocoding Service**: Automatic coordinate resolution using OpenStreetMap Nominatim API
- **Scheduled Sync**: Background process that syncs Notion data every 24 hours
- **Manual Sync**: Development-only feature for immediate data updates

### User Interface
- **Interactive Map**: Leaflet-based map with custom emoji markers for different location types
- **Location Sidebar**: Searchable and filterable list of locations with category badges
- **Location Cards**: Detailed cards showing location info, pricing, photos, and external links
- **Responsive Design**: Mobile-first approach with adaptive layout

### Search and Filtering
- **Text Search**: Real-time search across location names and descriptions
- **Tag-Based Filtering**: Filter by tags organized in 3 groups: Features (Wifi, Sockets, Tables & Seats, Outdoor Seating), Vibes (Music, Environment, Aesthetic), Hours (Early Bird, Late Night, Weekend Hours, 24/7). Multiple tags can be selected (AND logic). Tags are stored as Notion checkbox properties and synced as boolean columns.
- **Map Bounds Filtering**: Automatic filtering based on visible map area
- **Price Range Display**: Visual price indicators from Free to $$$

## Data Flow

1. **Content Creation**: Location data is managed in Notion databases with structured properties
2. **Data Synchronization**: Scheduled background process fetches data from Notion API
3. **Geocoding**: Addresses are automatically converted to coordinates using geocoding service
4. **Data Storage**: Processed location data is stored in PostgreSQL with proper validation
5. **Client Requests**: Frontend queries API endpoints for location data with various filters
6. **Real-time Updates**: TanStack Query manages cache invalidation and data freshness
7. **Map Rendering**: Locations are displayed on interactive map with custom markers
8. **User Interaction**: Search, filtering, and selection trigger appropriate data updates

## External Dependencies

### Core Dependencies
- **@neondatabase/serverless**: Serverless PostgreSQL connection
- **@notionhq/client**: Official Notion API client
- **drizzle-orm**: Type-safe database ORM
- **leaflet**: Interactive map library
- **@tanstack/react-query**: Server state management
- **react-apple-emojis**: Emoji rendering system

### UI Framework
- **@radix-ui**: Headless UI components for accessibility
- **tailwindcss**: Utility-first CSS framework
- **class-variance-authority**: Component variant management
- **react-hook-form**: Form handling and validation

### Development Tools
- **typescript**: Static type checking
- **vite**: Build tool and development server
- **tsx**: TypeScript execution for Node.js
- **esbuild**: Fast JavaScript bundler for production

## Deployment Strategy

### Build Process
- **Frontend**: Vite builds React app to `dist/public`
- **Backend**: esbuild bundles server code to `dist/index.js`
- **Database**: Drizzle migrations handle schema changes

### Environment Configuration
- **Development**: Local development with hot reload and real-time Notion sync
- **Production**: Optimized build with environment-specific feature flags
- **Database**: Neon serverless PostgreSQL with connection pooling

### Replit Integration
- **Auto-deployment**: Configured for Replit's autoscale deployment target
- **Port Configuration**: Server runs on port 5000 with proper external mapping
- **Module System**: Uses Node.js 20 with ES modules support

### Interactive Community Features
- **Post-it Notes & Photos**: The location detail page is a Figma-style infinite canvas with two creation modes: "Add Note" (colored post-it squares, text-only, 120-char limit, 6 pastel colors) and "Add Photo" (polaroid-style white-bordered frames with optional caption). Both are 144px fixed-size elements that users drag to position on the canvas before pinning. The `postit_notes` table has a `type` column (`"note"` or `"photo"`) to distinguish them. Canvas supports panning via mouse/touch drag. Newer items stack on top (z-index by array order). Images uploaded via multer (10MB limit) to `data/uploads/`.
- **Community Pins**: Users type an address to recommend a spot; the server geocodes it via Nominatim to get coordinates. Supports optional image upload. Pins stored in `community_pins` table (includes `address`, `image_url` columns). Displayed as blue SVG pin icons (green when promoted). Pin popups show address and uploaded image. Admin can promote pins or delete them.
- **Promote Pin Flow**: Clicking "Promote to Real Pin" opens a modal form pre-filled with the community pin's data (name, address, message). Admin fills in type, subtype, and feature tags. Submitting creates a new row in the Notion "SF Spots" database, triggers an immediate sync, and saves the original community recommendation as a special green-colored post-it note on the new location's postcard view. The pin is marked as promoted only after the note is successfully attached. Duplicate promotions are rejected (409). Component: `client/src/components/promote-pin-modal.tsx`.
- **Admin Authentication**: Two login methods: (1) dedicated `/admin` login page with password form, or (2) hidden easter egg by tapping "About" title 5 times. Uses `ADMIN_PASSWORD` env var for validation. Server issues in-memory Bearer tokens. Admin mode enables: gear icon (top-right) opening admin dashboard modal with Notion sync button, delete buttons on notes/photos, and promote/delete on community pins. Works in both dev and production. Token stored in localStorage, validated on page load via `GET /api/admin/check`. Admin routes: `POST /api/admin/login`, `POST /api/admin/logout`, `GET /api/admin/check`, `POST /api/admin/cleanup-orphaned-notes`. The `/api/sync-notion` endpoint requires admin auth in production.
- **Image Uploads**: Handled by multer with 10MB limit, stored in `data/uploads/` and also persisted as base64 in the DB (`image_data` column on `postit_notes` and `community_pins`). The `/uploads/` endpoint serves from disk first; if the file is missing, it falls back to the DB, re-caches to disk, and serves. `imageData` is stripped from all API responses to avoid sending large base64 payloads to the frontend. Existing uploads are backfilled into the DB on server startup.
- **Image Caching**: Notion image URLs are temporary (expire). The scheduler downloads them to `data/cached-images/` on disk and stores `/cached-images/...` paths in the DB. Original Notion URLs are preserved in `original_photo`, `original_photos`, `original_postcard_image`, `original_postcard_images` DB columns. The `/cached-images/` endpoint is a proxy: serves from disk if available, otherwise re-downloads from the original Notion URL, caches to disk, and serves. This ensures images work even on ephemeral filesystems (autoscale).

- **Recent Activity Feed**: A modal accessible via "Recent Activity" button (next to "Recommend a Spot" in bottom-right pills). Fetches from `GET /api/recent-activity` which merges recent `postit_notes` and `community_pins`, sorted by `createdAt` desc, limited to 50. Each item shows type icon, author, timestamp, message preview, and location name. Clicking a note/photo item opens that location's postcard modal. Cache is invalidated on all relevant mutations. Component: `client/src/components/recent-activity.tsx`.

## Changelog

Changelog:
- Mar 14, 2026. Removed type/subtype category system from UI (all locations are cafes now). Removed Type filter from sidebar and mobile filters, removed type/subtype badge from map popups, simplified promote pin modal.
- Mar 13, 2026. Added admin login page at /admin and admin dashboard modal with Notion sync button. Fixed promote pin button not appearing after admin login (popup HTML now updates when admin state changes). Added admin auth guard to sync-notion endpoint.
- Mar 13, 2026. Added promote-pin-to-card feature: promoting a community pin now opens a modal form, creates a Notion row in SF Spots database, triggers sync, and saves original recommendation as a special post-it note on the new location's postcard view.
- Mar 10, 2026. Updated geocoding to bias toward San Francisco when address doesn't explicitly mention SF. Tries SF-biased search first, then appends "San Francisco, CA" as fallback. Added one-time startup fix for Corgi Cafe pin with incorrect coordinates.
- Mar 10, 2026. Added Recent Activity feed showing notes, photos, and spot recommendations in a unified chronological view. Button placed next to "Recommend a Spot". Includes cache invalidation on all mutations.
- Mar 6, 2026. Separated "Add Note" and "Add Photo" into distinct creation flows on the canvas. Notes are text-only post-its; photos are polaroid-style white-bordered frames with optional caption. Added `type` column to `postit_notes` table.
- Mar 6, 2026. Changed community pin flow from click-on-map to address-based: users type an address, server geocodes it. Added image upload support to community pins. Pin popups now show address and uploaded photo.
- Mar 6, 2026. Added interactive community features: post-it notes on location detail pages (with image upload), community pins on the map (drop pin to recommend spots), promote/delete pins for admin.
- Mar 1, 2026. Added Type filter (Cafe, Public Space, Park, Others) to sidebar. Added support for multiple Postcard Images. Updated Notion transformer to use renamed "Logo" column.
- Feb 25, 2026. Removed Meals tag group, added Aesthetic (Vibes), Outdoor Seating (Features), and Hours group (Early Bird, Late Night, Weekend Hours, 24/7)
- Mar 6, 2026. Renamed to Coffee Club.
- Feb 24, 2026. Renamed to CoffeeU, updated color scheme (cream + bold blue), replaced type/subtype categories with tag-based system (Features/Vibes), tag data stored as Notion checkbox properties
- Mar 4, 2026. Fixed database table creation (locations table wasn't being created), switched Notion auth from Replit connector proxy to direct Internal Integration API key (NOTION_API_KEY env var), updated NOTION_PAGE_URL to new database link
- June 13, 2025. Initial setup