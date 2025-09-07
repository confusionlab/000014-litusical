import { AssetManager } from '@managers/AssetManager';
import { EmbedManager } from '@managers/EmbedManager';

export default async function demo(container: HTMLElement, assets: AssetManager) {
  container.innerHTML = '';

  const root = document.createElement('div');
  root.style.minHeight = '100vh';
  root.style.display = 'grid';
  root.style.placeItems = 'center';
  root.style.fontFamily = 'system-ui, -apple-system, Segoe UI, Roboto, Helvetica, Arial, sans-serif';

  const box = document.createElement('div');
  box.style.padding = '24px 28px';
  box.style.borderRadius = '12px';
  box.style.boxShadow = '0 8px 30px rgba(0,0,0,0.08)';
  box.style.background = 'white';
  box.style.textAlign = 'center';

  const title = document.createElement('div');
  title.textContent = 'embed-scene demo';
  title.style.fontSize = '20px';
  title.style.fontWeight = '700';
  title.style.marginBottom = '10px';

  const img = document.createElement('img');
  img.alt = 'Asset demo';
  img.width = 120;
  img.height = 120;
  img.loading = 'lazy';
  img.src = assets.resolve('logo.svg');

  const hint = document.createElement('div');
  hint.textContent = 'Add .ts scenes to src/scenes and use ?scene=name in dev.';
  hint.style.marginTop = '12px';
  hint.style.opacity = '0.75';

  box.appendChild(title);
  box.appendChild(img);
  box.appendChild(hint);
  root.appendChild(box);
  container.appendChild(root);
}

// Standalone auto-init for production embeds
EmbedManager.autoInit(demo);


