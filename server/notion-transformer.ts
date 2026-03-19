// Helper function to transform Notion data with proper price parsing
export function transformNotionLocation(page: any) {
  const properties = page.properties;
  
  // Parse price with comprehensive logic
  let price = 1; // default
  
  // Try different price property names and formats
  if (properties["Price (1-3)"]?.number !== undefined) {
    price = properties["Price (1-3)"].number;
  } else if (properties.Price?.number !== undefined) {
    price = properties.Price.number;
  } else if (properties["Price (1-3)"]?.select?.name) {
    const priceStr = properties["Price (1-3)"].select.name;
    price = parsePriceString(priceStr);
  } else if (properties.Price?.select?.name) {
    const priceStr = properties.Price.select.name;
    price = parsePriceString(priceStr);
  } else if (properties["Cost"]?.select?.name) {
    const priceStr = properties["Cost"].select.name;
    price = parsePriceString(priceStr);
  }
  
  return {
    notionId: page.id,
    name: (properties.Name?.title || properties.Title?.title || []).map((t: any) => t.plain_text).join("") || "Untitled Location",
    description: (properties.Description?.rich_text || []).map((t: any) => t.plain_text).join(""),
    price: price,
    photo: properties.Logo?.files?.[0]?.file?.url || 
           properties.Logo?.files?.[0]?.external?.url ||
           properties.Photo?.files?.[0]?.file?.url || 
           properties.Photo?.files?.[0]?.external?.url || null,
    photos: ((properties.Logo?.files?.length ? properties.Logo.files : properties.Photo?.files) || [])
      .map((f: any) => f.file?.url || f.external?.url)
      .filter(Boolean),
    notes: (properties["Notes"]?.rich_text || []).map((t: any) => t.plain_text).join("") || null,
    postcardImage: properties["Postcard Image"]?.files?.[0]?.file?.url ||
                   properties["Postcard Image"]?.files?.[0]?.external?.url || null,
    postcardImages: (properties["Postcard Image"]?.files || [])
      .map((f: any) => f.file?.url || f.external?.url)
      .filter(Boolean),
    address: (properties.Address?.rich_text || []).map((t: any) => t.plain_text).join(""),
    type: properties.Type?.select?.name || "Other",
    subtype: properties.Subtype?.select?.name || 
             (properties.Subtype?.rich_text || []).map((t: any) => t.plain_text).join("") || "",
    lastVisited: properties["Last Visited"]?.date?.start || 
                properties.LastVisited?.date?.start || null,
    hasWifi: properties["Wifi"]?.checkbox ?? false,
    hasSockets: properties["Sockets"]?.checkbox ?? false,
    hasTablesSeats: properties["Tables & Seats"]?.checkbox ?? false,
    hasMusic: properties["Music"]?.checkbox ?? false,
    hasEnvironment: properties["Environment"]?.checkbox ?? false,
    hasAesthetic: properties["Aesthetic"]?.checkbox ?? false,
    hasSocial: properties["Social"]?.checkbox ?? false,
    hasWork: properties["Work"]?.checkbox ?? false,
    hasReading: properties["Reading"]?.checkbox ?? false,
    hasOutdoorSeating: properties["Outdoor Seating"]?.checkbox ?? false,
    hasEarlyBird: properties["Early Bird"]?.checkbox ?? false,
    hasLateNight: properties["Closes Late"]?.checkbox ?? false,
    hasWeekendHours: properties["Weekend Hours"]?.checkbox ?? false,
    has24_7: properties["24/7"]?.checkbox ?? false,
  };
}

function parsePriceString(priceStr: string): number {
  if (!priceStr) return 1;
  
  const str = priceStr.toLowerCase().trim();
  
  if (str === "$" || str === "1") return 1;
  if (str === "$$" || str === "2") return 2;
  if (str === "$$$" || str === "3") return 3;
  if (str === "free" || str === "0") return 0;
  
  // Try to parse as number
  const num = parseInt(priceStr);
  if (!isNaN(num) && num >= 0 && num <= 3) return num;
  
  return 1; // default fallback
}