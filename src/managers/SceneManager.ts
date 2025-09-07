import { AssetManager } from './AssetManager';

type SceneModule = {
  default: (container: HTMLElement, assets: AssetManager) => void | Promise<void>;
};

type SceneLoader = () => Promise<SceneModule>;

function deriveSceneNameFromPath(filePath: string): string {
  const normalized = filePath.replace(/\\/g, '/');
  const match = normalized.match(/src\/scenes\/(.+?)\.ts$/);
  if (!match) return normalized;
  return match[1];
}

function getRequestedSceneName(): string | null {
  const url = new URL(window.location.href);
  const fromQuery = url.searchParams.get('scene');
  if (fromQuery) return fromQuery;

  if (url.hash) {
    const h = url.hash.replace(/^#/, '');
    if (h.startsWith('scene=')) return h.slice('scene='.length);
    if (h.length > 0) return h;
  }

  const currentScript = document.currentScript as HTMLScriptElement | null;
  if (currentScript) {
    const fromData = currentScript.getAttribute('data-scene');
    if (fromData) return fromData;
  }
  return null;
}

export class SceneManager {
  static async mount(container: HTMLElement): Promise<void> {
    const loaders: Record<string, SceneLoader> = import.meta.glob<SceneModule>('/src/scenes/**/*.ts');
    const sceneNames = Object.keys(loaders).map(deriveSceneNameFromPath).sort();

    if (sceneNames.length === 0) {
      container.textContent = 'No scenes found in src/scenes';
      return;
    }

    const requestedName = getRequestedSceneName();
    const selectedName = requestedName && sceneNames.includes(requestedName)
      ? requestedName
      : sceneNames[0];

    if (import.meta.env.DEV) {
      this.attachDevSelector(container, sceneNames, selectedName);
    }

    const selectedLoaderEntry = Object.entries(loaders).find(([path]) => deriveSceneNameFromPath(path) === selectedName);
    if (!selectedLoaderEntry) {
      container.textContent = `Scene not found: ${selectedName}`;
      return;
    }

    const assets = new AssetManager();
    const module = await selectedLoaderEntry[1]();
    await module.default(container, assets);
  }

  private static attachDevSelector(container: HTMLElement, sceneNames: string[], selectedName: string): void {
    const wrapper = document.createElement('div');
    wrapper.style.position = 'fixed';
    wrapper.style.top = '8px';
    wrapper.style.right = '8px';
    wrapper.style.background = 'rgba(0,0,0,0.6)';
    wrapper.style.color = 'white';
    wrapper.style.padding = '6px 8px';
    wrapper.style.borderRadius = '6px';
    wrapper.style.fontFamily = 'system-ui, -apple-system, Segoe UI, Roboto, Helvetica, Arial, sans-serif';
    wrapper.style.zIndex = '9999';

    const label = document.createElement('label');
    label.textContent = 'Scene: ';
    label.style.marginRight = '6px';

    const select = document.createElement('select');
    for (const name of sceneNames) {
      const option = document.createElement('option');
      option.value = name;
      option.textContent = name;
      if (name === selectedName) option.selected = true;
      select.appendChild(option);
    }
    select.onchange = () => {
      const url = new URL(window.location.href);
      url.searchParams.set('scene', select.value);
      window.location.href = url.toString();
    };

    wrapper.appendChild(label);
    wrapper.appendChild(select);
    document.body.appendChild(wrapper);
  }
}


