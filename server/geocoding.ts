interface GeocodingResult {
  latitude: number;
  longitude: number;
  confidence: number;
}

interface OpenCageResponse {
  results: Array<{
    geometry: {
      lat: number;
      lng: number;
    };
    confidence: number;
  }>;
  status: {
    code: number;
    message: string;
  };
}

export class GeocodingService {
  private baseUrl = 'https://nominatim.openstreetmap.org/search';
  private cache: Map<string, GeocodingResult> = new Map();

  constructor() {
    // Using free Nominatim service - no API key required
  }

  private cleanAddress(address: string): string {
    return address
      .replace(/#\s*\w+/gi, '')
      .replace(/\b(suite|ste|unit|apt|room|fl|floor)\s*\.?\s*\w+/gi, '')
      .replace(/\s{2,}/g, ' ')
      .replace(/,\s*,/g, ',')
      .trim();
  }

  private sfBounds = {
    viewbox: '-122.52,37.70,-122.35,37.82',
  };

  private isInSanFrancisco(lat: number, lng: number): boolean {
    return lat >= 37.70 && lat <= 37.82 && lng >= -122.52 && lng <= -122.35;
  }

  private async tryGeocode(query: string, retries = 3, biasSF = false): Promise<GeocodingResult | null> {
    const encodedAddress = encodeURIComponent(query);
    let url = `${this.baseUrl}?q=${encodedAddress}&format=json&limit=1&countrycodes=us`;
    if (biasSF) {
      url += `&viewbox=${this.sfBounds.viewbox}&bounded=0`;
    }

    for (let attempt = 0; attempt < retries; attempt++) {
      const response = await fetch(url, {
        headers: {
          'User-Agent': 'CoffeeClub-App/1.0 (https://coffeeclub.eunified.world)'
        }
      });

      if (response.status === 429) {
        const waitTime = (attempt + 1) * 2000;
        console.log(`Rate limited, waiting ${waitTime}ms before retry...`);
        await new Promise(resolve => setTimeout(resolve, waitTime));
        continue;
      }

      if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status}`);
      }

      const data = await response.json();

      if (!Array.isArray(data) || data.length === 0) {
        return null;
      }

      const result = data[0];
      return {
        latitude: parseFloat(result.lat),
        longitude: parseFloat(result.lon),
        confidence: result.importance || 0.5,
      };
    }
    return null;
  }

  private expandAbbreviations(str: string): string {
    return str
      .replace(/\bSt\b(?!\.)/gi, 'Street')
      .replace(/\bSt\.\s/gi, 'Street ')
      .replace(/\bAve\b\.?/gi, 'Avenue')
      .replace(/\bBlvd\b\.?/gi, 'Boulevard')
      .replace(/\bDr\b\.?/gi, 'Drive')
      .replace(/\bLn\b\.?/gi, 'Lane')
      .replace(/\bRd\b\.?/gi, 'Road')
      .replace(/\bCt\b\.?/gi, 'Court')
      .replace(/\bPl\b\.?/gi, 'Place')
      .replace(/\bPkwy\b\.?/gi, 'Parkway');
  }

  private getSearchVariants(address: string): string[] {
    const cleaned = this.cleanAddress(address);
    const variants = [cleaned];

    const expanded = this.expandAbbreviations(cleaned);
    if (expanded !== cleaned) variants.push(expanded);

    const withoutZip = cleaned.replace(/\b\d{5}(-\d{4})?\b/g, '').replace(/,\s*$/, '').trim();
    if (withoutZip !== cleaned) variants.push(withoutZip);

    const expandedNoZip = this.expandAbbreviations(withoutZip);
    if (expandedNoZip !== withoutZip) variants.push(expandedNoZip);

    const streetOnly = cleaned.replace(/,.*$/, '').trim();
    const city = address.match(/,\s*([^,]+),\s*\w{2}/)?.[1]?.trim();
    if (city && streetOnly !== cleaned) {
      variants.push(`${streetOnly}, ${city}`);
      const expandedStreet = this.expandAbbreviations(streetOnly);
      if (expandedStreet !== streetOnly) variants.push(`${expandedStreet}, ${city}`);
    }

    return [...new Set(variants)];
  }

  async geocodeAddress(address: string): Promise<GeocodingResult | null> {
    if (this.cache.has(address)) {
      console.log(`Using cached coordinates for: ${address}`);
      return this.cache.get(address)!;
    }

    const addressMentionsSF = /san\s*francisco|sf\b/i.test(address);
    const shouldBiasSF = !addressMentionsSF;

    try {
      const variants = this.getSearchVariants(address);

      if (shouldBiasSF) {
        for (const variant of variants) {
          console.log(`Geocoding attempt (SF bias): ${variant}`);
          const result = await this.tryGeocode(variant, 3, true);
          if (result && this.isInSanFrancisco(result.latitude, result.longitude)) {
            this.cache.set(address, result);
            console.log(`Geocoded (SF bias) and cached: ${address} -> ${result.latitude}, ${result.longitude}`);
            return result;
          }
          await new Promise(resolve => setTimeout(resolve, 1100));
        }

        const sfVariant = `${this.cleanAddress(address)}, San Francisco, CA`;
        console.log(`Geocoding attempt (SF appended): ${sfVariant}`);
        const sfResult = await this.tryGeocode(sfVariant);
        if (sfResult && this.isInSanFrancisco(sfResult.latitude, sfResult.longitude)) {
          this.cache.set(address, sfResult);
          console.log(`Geocoded (SF appended) and cached: ${address} -> ${sfResult.latitude}, ${sfResult.longitude}`);
          return sfResult;
        }
        await new Promise(resolve => setTimeout(resolve, 1100));
      }

      for (const variant of variants) {
        console.log(`Geocoding attempt: ${variant}`);
        const result = await this.tryGeocode(variant);
        if (result) {
          this.cache.set(address, result);
          console.log(`Geocoded and cached: ${address} -> ${result.latitude}, ${result.longitude}`);
          return result;
        }
        await new Promise(resolve => setTimeout(resolve, 1100));
      }

      const parts = address.split(',').map(s => s.trim());
      if (parts.length >= 2) {
        const street = this.cleanAddress(parts[0]);
        const city = parts[1];
        const structuredUrl = `${this.baseUrl}?street=${encodeURIComponent(street)}&city=${encodeURIComponent(city)}&country=US&format=json&limit=1`;
        console.log(`Geocoding structured fallback: street=${street}, city=${city}`);
        await new Promise(resolve => setTimeout(resolve, 1100));
        const response = await fetch(structuredUrl, {
          headers: { 'User-Agent': 'CoffeeClub-App/1.0 (https://coffeeclub.eunified.world)' }
        });
        if (response.ok) {
          const data = await response.json();
          if (Array.isArray(data) && data.length > 0) {
            const r = {
              latitude: parseFloat(data[0].lat),
              longitude: parseFloat(data[0].lon),
              confidence: data[0].importance || 0.5,
            };
            this.cache.set(address, r);
            console.log(`Geocoded (structured) and cached: ${address} -> ${r.latitude}, ${r.longitude}`);
            return r;
          }
        }
      }

      console.warn(`No geocoding results found for address: ${address}`);
      return null;
    } catch (error) {
      console.error('Error geocoding address:', error);
      return null;
    }
  }

  async geocodeAddresses(addresses: string[]): Promise<Map<string, GeocodingResult>> {
    const results = new Map<string, GeocodingResult>();
    
    // Process addresses with a small delay to avoid rate limiting
    for (const address of addresses) {
      const result = await this.geocodeAddress(address);
      if (result) {
        results.set(address, result);
      }
      await new Promise(resolve => setTimeout(resolve, 1100));
    }
    
    return results;
  }
}

export const geocodingService = new GeocodingService();
