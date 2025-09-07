import * as THREE from 'three';
import { AssetManager } from '@managers/AssetManager';
import { EmbedManager } from '@managers/EmbedManager';

export default async function litusicalScene(container: HTMLElement, assets: AssetManager) {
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

  // Create a simple cube
  const geometry = new THREE.BoxGeometry(1, 1, 1);
  const material = new THREE.MeshBasicMaterial({ color: 0x00ff00 });
  const cube = new THREE.Mesh(geometry, material);
  scene.add(cube);

  // Position the camera
  camera.position.z = 5;

  // Animation loop
  function animate() {
    requestAnimationFrame(animate);

    // Rotate the cube
    cube.rotation.x += 0.01;
    cube.rotation.y += 0.01;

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

  // Cleanup function
  return () => {
    window.removeEventListener('resize', onWindowResize);
    renderer.dispose();
    geometry.dispose();
    material.dispose();
  };
}

// Standalone auto-init for production embeds
EmbedManager.autoInit(litusicalScene);
