export class EmbedManager {
  /**
   * Creates an AssetManager with the appropriate asset base URL for embedded scenes.
   * Priority order:
   * 1. Explicit data-assets-base attribute
   * 2. Extract base URL from script source and append /assets/
   */
  static createAssetManager(scriptElement: HTMLScriptElement): AssetManager {
    const explicitAssetsBase = scriptElement.getAttribute('data-assets-base');

    if (explicitAssetsBase) {
      return new AssetManager({ assetsBaseUrl: explicitAssetsBase });
    }
    
    // Extract base URL from script source and append /assets/
    try {
      const scriptSrc = scriptElement.src;
      const url = new URL(scriptSrc);
      const baseUrl = `${url.protocol}//${url.host}`;
      const assetsBase = `${baseUrl}/assets/`;
      return new AssetManager({ assetsBaseUrl: assetsBase });
    } catch {
      // If URL parsing fails, return default AssetManager
      return new AssetManager();
    }
  }

  /**
   * Finds the target container for embedding.
   * Priority order:
   * 1. data-target attribute selector
   * 2. #scene element
   * 3. Script's parent element
   */
  static findTargetContainer(scriptElement: HTMLScriptElement): HTMLElement | null {
    const targetSelector = scriptElement.getAttribute('data-target') || '#scene';
    const container = document.querySelector<HTMLElement>(targetSelector);
    
    if (container) return container;
    
    // Fallback to parent element
    return scriptElement.parentElement as HTMLElement | null;
  }

  /**
   * Auto-initializes a scene when loaded as a standalone script.
   * Only runs in production and when not in dev mode.
   */
  static autoInit(sceneFunction: (container: HTMLElement, assets: AssetManager) => void | Promise<void>): void {
    // Only run auto-init when executed as a top-level script file
    if (typeof window === 'undefined') return;

    const isDev = import.meta?.env?.DEV === true;
    if (isDev) return; // avoid double-running in dev where main.ts manages mounting

    const currentScript = document.currentScript as HTMLScriptElement | null;
    if (!currentScript) return;

    const container = this.findTargetContainer(currentScript);
    if (!container) return;

    try {
      const assets = this.createAssetManager(currentScript);
      sceneFunction(container, assets);
    } catch {
      // If initialization fails, skip silently
    }
  }
}

// Import AssetManager for type reference
import { AssetManager } from './AssetManager';
