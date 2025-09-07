import * as THREE from 'three';
import { CameraConfig } from './types';

/**
 * Create a default perspective camera
 */
export function createDefaultCamera(config: CameraConfig = {}): THREE.PerspectiveCamera {
  const {
    fov = 75,
    near = 0.1,
    far = 1000
  } = config;
  
  return new THREE.PerspectiveCamera(fov, window.innerWidth / window.innerHeight, near, far);
}

/**
 * Setup camera from model or use default
 */
export function setupCamera(scene: THREE.Scene, model: THREE.Object3D, config: CameraConfig = {}): THREE.PerspectiveCamera {
  const {
    defaultPosition = [0, 0, 5],
    defaultLookAt = [0, 0, 0]
  } = config;
  
  // Look for the Blender camera
  const blenderCamera = model.getObjectByName('Camera');
  if (blenderCamera && blenderCamera instanceof THREE.Camera) {
    console.log('Found Blender camera, using it instead of default camera');
    console.log('Blender camera position BEFORE assignment:', blenderCamera.position);
    console.log('Blender camera rotation BEFORE assignment:', blenderCamera.rotation);
    
    // Use the Blender camera and preserve ALL its properties
    const camera = blenderCamera as THREE.PerspectiveCamera;
    
    console.log('Camera position AFTER assignment:', camera.position);
    console.log('Camera rotation AFTER assignment:', camera.rotation);
    
    // Preserve Blender camera settings completely
    if (camera instanceof THREE.PerspectiveCamera) {
      console.log('Blender camera original settings:');
      console.log('  - FOV:', camera.fov);
      console.log('  - Near:', camera.near);
      console.log('  - Far:', camera.far);
      console.log('  - Zoom:', camera.zoom);
      
      // Only update aspect ratio for window resize, preserve everything else
      camera.aspect = window.innerWidth / window.innerHeight;
      camera.updateProjectionMatrix();
      
      console.log('Blender camera settings preserved (only aspect ratio updated)');
    }
    
    // Keep Blender camera under the GLB model so animation tracks bind correctly
    console.log('Keeping Blender camera under GLB model for animation binding');
    return camera;
  } else {
    console.log('No Blender camera found, using default camera');
    const camera = createDefaultCamera(config);
    camera.position.set(...defaultPosition);
    camera.lookAt(...defaultLookAt);
    console.log('Set default camera position to', defaultPosition);
    return camera;
  }
}

/**
 * Handle window resize for camera
 */
export function handleCameraResize(camera: THREE.PerspectiveCamera): void {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
}
