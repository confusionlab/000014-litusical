import * as THREE from 'three';
import { GLTFLoader } from 'three-stdlib';
import { AssetManager } from '@managers/AssetManager';
import { EmbedManager } from '@managers/EmbedManager';

export default async function litusicalScene(container: HTMLElement, assets: AssetManager): Promise<void> {
  // Clear the container
  container.innerHTML = '';

  // Create a basic Three.js scene
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(75, window.innerWidth / window.innerHeight, 0.1, 1000);
  const renderer = new THREE.WebGLRenderer({ antialias: true });

  // Set up the renderer
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.setClearColor(0x222222); // Dark gray background
  container.appendChild(renderer.domElement);

  // Add some lighting
  const ambientLight = new THREE.AmbientLight(0x404040, 0.6);
  scene.add(ambientLight);
  
  const directionalLight = new THREE.DirectionalLight(0xffffff, 0.8);
  directionalLight.position.set(1, 1, 1);
  scene.add(directionalLight);

  // Load the GLB model
  const loader = new GLTFLoader();
  let model: THREE.Object3D | null = null;
  let mixer: THREE.AnimationMixer | null = null;

  try {
    const gltf = await loader.loadAsync(assets.resolve('animation.glb'));
    model = gltf.scene;
    scene.add(model);

    // Set up animations if they exist
    if (gltf.animations && gltf.animations.length > 0) {
      mixer = new THREE.AnimationMixer(model);
      gltf.animations.forEach((clip) => {
        mixer!.clipAction(clip).play();
      });
    }

    // Center and scale the model
    const box = new THREE.Box3().setFromObject(model);
    const center = box.getCenter(new THREE.Vector3());
    const size = box.getSize(new THREE.Vector3());
    
    // Center the model
    model.position.sub(center);
    
    // Scale the model to fit in view
    const maxDim = Math.max(size.x, size.y, size.z);
    const scale = 2 / maxDim;
    model.scale.setScalar(scale);

    console.log('GLB model loaded successfully');
  } catch (error) {
    console.error('Error loading GLB model:', error);
    
    // Fallback: create a simple cube if model fails to load
    const geometry = new THREE.BoxGeometry(1, 1, 1);
    const material = new THREE.MeshBasicMaterial({ color: 0x00ff00 });
    const cube = new THREE.Mesh(geometry, material);
    scene.add(cube);
    model = cube;
  }

  // Position the camera
  camera.position.z = 5;

  // Animation loop
  function animate() {
    requestAnimationFrame(animate);

    // Update animation mixer if it exists
    if (mixer) {
      mixer.update(0.016); // ~60fps
    }

    // Render the scene
    renderer.render(scene, camera);
  }

  // Handle window resize
  function onWindowResize() {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
  }

  window.addEventListener('resize', onWindowResize);

  // Start the animation
  animate();

  // Note: Cleanup is handled by the browser when the page unloads
  // For more sophisticated cleanup, you might want to store references
  // and provide a cleanup method separately
}

// Standalone auto-init for production embeds
EmbedManager.autoInit(litusicalScene);
