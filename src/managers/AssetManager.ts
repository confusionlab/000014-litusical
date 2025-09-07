type AssetManagerOptions = {
  assetsBaseUrl?: string;
};

export class AssetManager {
  private readonly assetsBaseUrl?: string;

  constructor(options: AssetManagerOptions = {}) {
    this.assetsBaseUrl = options.assetsBaseUrl;
  }

  resolve(path: string): string {
    const normalized = path.replace(/^\/+/, '');

    // If an explicit base URL is provided (e.g., from a standalone embedded scene), use it.
    if (this.assetsBaseUrl) {
      return new URL(normalized, this.assetsBaseUrl).toString();
    }

    if (import.meta.env.DEV) {
      return `./${normalized}`;
    }
    try {
      const url = new URL(import.meta.url);
      return `${url.origin}/assets/${normalized}`;
    } catch {
      // Fallback to relative path for production if URL parsing fails
      return `/assets/${normalized}`;
    }
  }
}


