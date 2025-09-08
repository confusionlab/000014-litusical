import { SceneManager } from './managers/SceneManager';

const container = document.getElementById('scene')!;
SceneManager.mount(container);

// Dev-only: Style the scene container to be positioned fixed with z-index -1
if (import.meta.env.DEV) {
  const sceneContainer = document.getElementById('scene');
  if (sceneContainer) {
    sceneContainer.style.position = 'fixed';
    sceneContainer.style.top = '0';
    sceneContainer.style.left = '0';
    sceneContainer.style.width = '100%';
    sceneContainer.style.height = '100%';
    sceneContainer.style.zIndex = '-1';
  }
}


