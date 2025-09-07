import * as THREE from 'three';
import { GLTFLoader } from 'three-stdlib';
import { ModelConfig } from './types';

/**
 * Load a GLB model from assets
 */
export async function loadGLBModel(assets: any, modelPath: string): Promise<THREE.Object3D> {
  const loader = new GLTFLoader();
  try {
    const gltf = await loader.loadAsync(assets.resolve(modelPath));
    return gltf.scene;
  } catch (error) {
    console.error('Error loading GLB model:', error);
    throw error;
  }
}

/**
 * Analyze model contents and return categorized objects
 */
export function analyzeModel(model: THREE.Object3D) {
  const allObjects: string[] = [];
  const animatedObjects: string[] = [];
  const lights: string[] = [];
  const cameras: string[] = [];
  
  model.traverse((child) => {
    allObjects.push(`${child.name || 'unnamed'} (${child.constructor.name})`);
    if (child.animations && child.animations.length > 0) {
      animatedObjects.push(`${child.name || 'unnamed'} has ${child.animations.length} animations`);
    }
    if (child instanceof THREE.Light) {
      lights.push(`${child.name || 'unnamed'} (${child.constructor.name})`);
    }
    if (child instanceof THREE.Camera) {
      cameras.push(`${child.name || 'unnamed'} (${child.constructor.name})`);
    }
  });
  
  return { allObjects, animatedObjects, lights, cameras };
}

/**
 * Setup lighting for the scene based on model contents
 */
export function setupLighting(scene: THREE.Scene, model: THREE.Object3D, config: ModelConfig = {}) {
  const { lightIntensityDivisor = 250 } = config;
  const { lights } = analyzeModel(model);
  
  if (lights.length === 0) {
    console.log('No lights found in GLB, adding default lighting');
    const ambientLight = new THREE.AmbientLight(0x404040, 10);
    scene.add(ambientLight);
    
    const directionalLight = new THREE.DirectionalLight(0xffffff, 2);
    directionalLight.position.set(1, 1, 1);
    // Enable and tune shadows for the default light (DISABLED FOR NOW)
    // directionalLight.castShadow = true;
    // directionalLight.shadow.mapSize.set(2048, 2048);
    // Configure shadow camera frustum for better quality
    // const d = 10;
    // const shadowCam = directionalLight.shadow.camera as THREE.OrthographicCamera;
    // shadowCam.left = -d;
    // shadowCam.right = d;
    // shadowCam.top = d;
    // shadowCam.bottom = -d;
    // shadowCam.near = 0.1;
    // shadowCam.far = 50;
    scene.add(directionalLight);
  } else {
    console.log('Using lights from GLB model:', lights);
    console.log(`Dividing light intensities by ${lightIntensityDivisor}`);
    
    // Adjust intensity of all lights from GLB
    model.traverse((child) => {
      if (child instanceof THREE.Light) {
        const originalIntensity = child.intensity;
        child.intensity = originalIntensity / lightIntensityDivisor;
        console.log(`Light "${child.name || 'unnamed'}": ${originalIntensity} → ${child.intensity}`);
        // Enable shadows for supported lights (DISABLED FOR NOW)
        // if (child instanceof THREE.DirectionalLight || child instanceof THREE.SpotLight || child instanceof THREE.PointLight) {
        //   child.castShadow = true;
        //   child.shadow.mapSize.set(1024, 1024);
        //   child.shadow.bias = -0.0001;
        // }
      }
    });
  }
}

/**
 * Center and scale the model to fit in view
 */
export function centerAndScaleModel(model: THREE.Object3D, config: ModelConfig = {}) {
  const { defaultScale = 3 } = config;
  
  const box = new THREE.Box3().setFromObject(model);
  const center = box.getCenter(new THREE.Vector3());
  const size = box.getSize(new THREE.Vector3());
  
  console.log('Model bounding box:', { center, size });
  
  // Reset model position and scale first
  model.position.set(0, 0, 0);
  model.scale.set(1, 1, 1);
  
  // Center the model
  model.position.sub(center);
  
  // Scale the model to fit in view
  const maxDim = Math.max(size.x, size.y, size.z);
  let scale = 1;
  if (maxDim > 0) {
    scale = defaultScale / maxDim;
  }
  model.scale.setScalar(scale);
  
  console.log('Model positioned at:', model.position);
  console.log('Model scale:', model.scale);
  console.log('Model visible:', model.visible);
}

/**
 * Ensure model is visible and has proper materials
 */
export function setupModelMaterials(model: THREE.Object3D, config: ModelConfig = {}) {
  const { fallbackMaterial = { color: 0x888888, transparent: false } } = config;
  
  model.visible = true;
  model.traverse((child) => {
    if (child instanceof THREE.Mesh) {
      child.visible = true;
      // Enable shadow casting/receiving on all meshes (DISABLED FOR NOW)
      // child.castShadow = true;
      // child.receiveShadow = true;
      // Only provide a fallback if there is NO material at all
      if (!child.material) {
        child.material = new THREE.MeshLambertMaterial(fallbackMaterial);
      }

      // Ensure texture color spaces are correct without overriding glTF materials
      const materials = Array.isArray(child.material) ? child.material : [child.material];
      materials.forEach((mat) => {
        const material = mat as THREE.Material & { map?: THREE.Texture; emissiveMap?: THREE.Texture };
        if (material && (material as any).map) {
          ((material as any).map as THREE.Texture).colorSpace = THREE.SRGBColorSpace;
          (material as any).map.needsUpdate = true;
        }
        if (material && (material as any).emissiveMap) {
          ((material as any).emissiveMap as THREE.Texture).colorSpace = THREE.SRGBColorSpace;
          (material as any).emissiveMap.needsUpdate = true;
        }
      });
    }
  });
  console.log('Model visibility set to:', model.visible);
}

/**
 * Create a fallback cube if model loading fails
 */
export function createFallbackModel(): THREE.Mesh {
  const geometry = new THREE.BoxGeometry(1, 1, 1);
  const material = new THREE.MeshBasicMaterial({ color: 0x00ff00 });
  return new THREE.Mesh(geometry, material);
}
