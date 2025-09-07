import * as THREE from 'three';
import { GLTFLoader } from 'three-stdlib';
import { AssetManager } from '@managers/AssetManager';
import { EmbedManager } from '@managers/EmbedManager';

// Easing functions
const easingFunctions = {
  linear: (t: number) => t,
  easeInOut: (t: number) => t < 0.5 ? 2 * t * t : -1 + (4 - 2 * t) * t,
  easeIn: (t: number) => t * t,
  easeOut: (t: number) => t * (2 - t),
  easeInOutCubic: (t: number) => t < 0.5 ? 4 * t * t * t : (t - 1) * (2 * t - 2) * (2 * t - 2) + 1,
  easeInOutQuart: (t: number) => t < 0.5 ? 8 * t * t * t * t : 1 - 8 * (--t) * t * t * t,
  easeInOutQuint: (t: number) => t < 0.5 ? 16 * t * t * t * t * t : 1 + 16 * (--t) * t * t * t * t,
  easeInOutSine: (t: number) => -(Math.cos(Math.PI * t) - 1) / 2,
  easeInOutExpo: (t: number) => t === 0 ? 0 : t === 1 ? 1 : t < 0.5 ? Math.pow(2, 20 * t - 10) / 2 : (2 - Math.pow(2, -20 * t + 10)) / 2,
  easeInOutCirc: (t: number) => t < 0.5 ? (1 - Math.sqrt(1 - Math.pow(2 * t, 2))) / 2 : (Math.sqrt(1 - Math.pow(-2 * t + 2, 2)) + 1) / 2,
  easeInOutBack: (t: number) => {
    const c1 = 1.70158;
    const c2 = c1 * 1.525;
    return t < 0.5 ? (Math.pow(2 * t, 2) * ((c2 + 1) * 2 * t - c2)) / 2 : (Math.pow(2 * t - 2, 2) * ((c2 + 1) * (t * 2 - 2) + c2) + 2) / 2;
  },
  easeInOutElastic: (t: number) => {
    const c5 = (2 * Math.PI) / 4.5;
    return t === 0 ? 0 : t === 1 ? 1 : t < 0.5 ? -(Math.pow(2, 20 * t - 10) * Math.sin((20 * t - 11.125) * c5)) / 2 : (Math.pow(2, -20 * t + 10) * Math.sin((20 * t - 11.125) * c5)) / 2 + 1;
  }
};

type EasingFunction = (t: number) => number;

interface StateTransition {
  fromIndex: number;
  toIndex: number;
  duration: number;
  easingFn: EasingFunction;
  startTime: number;
  isActive: boolean;
}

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

  // State management
  let model: THREE.Object3D | null = null;
  let mixer: THREE.AnimationMixer | null = null;
  let stateClips: THREE.AnimationClip[] = [];
  let stateActions: THREE.AnimationAction[] = [];
  let currentState = 0;
  let activeTransition: StateTransition | null = null;
  const clock = new THREE.Clock();

  // Load the GLB model
  const loader = new GLTFLoader();

  try {
    const gltf = await loader.loadAsync(assets.resolve('animation.glb'));
    model = gltf.scene;
    scene.add(model);

    // Initialize mixer after model is loaded
    mixer = new THREE.AnimationMixer(model);

    // Debug: Log all available animations
    console.log('Available animations:', gltf.animations.map(clip => clip.name));
    
    // Find the "States" clip (try different possible names)
    let statesClip = gltf.animations.find(clip => clip.name === 'States');
    if (!statesClip) {
      statesClip = gltf.animations.find(clip => clip.name.toLowerCase().includes('state'));
    }
    if (!statesClip) {
      statesClip = gltf.animations.find(clip => clip.name.toLowerCase().includes('pose'));
    }
    if (!statesClip && gltf.animations.length > 0) {
      // Use the first animation as fallback
      statesClip = gltf.animations[0];
      console.log('Using first available animation as States clip:', statesClip.name);
    }
    
    if (statesClip && mixer) {
      console.log('Found States clip with', statesClip.duration, 'seconds duration');
      console.log('States clip tracks:', statesClip.tracks.length);
      
      // Calculate number of states based on duration and frame rate
      // Assuming 30fps, each frame is 1/30 seconds
      const frameRate = 30;
      const numStates = Math.floor(statesClip.duration * frameRate);
      
      console.log('Creating', numStates, 'state clips');
      
      // Create individual clips for each state
      for (let i = 0; i < numStates; i++) {
        const startTime = i / frameRate;
        const endTime = (i + 1) / frameRate;
        
        // Create a subclip for this state
        const stateClip = THREE.AnimationUtils.subclip(
          statesClip,
          `State_${i}`,
          startTime,
          endTime
        );
        
        stateClips.push(stateClip);
        
        // Create action for this state
        const action = mixer.clipAction(stateClip);
        action.setEffectiveWeight(0); // Start with weight 0
        action.paused = true; // Keep paused
        action.time = 0; // Set to frame 0 of the subclip
        stateActions.push(action);
      }
      
      // Set initial state (State 1)
      if (stateActions.length > 1) {
        stateActions[1].setEffectiveWeight(1);
        currentState = 1;
        console.log('Set initial state to State 1');
      } else if (stateActions.length > 0) {
        stateActions[0].setEffectiveWeight(1);
        currentState = 0;
        console.log('Set initial state to State 0 (only one state available)');
      }
      
    } else {
      console.warn('No suitable animation clip found or mixer not available');
      console.log('Available animation names:', gltf.animations.map(clip => clip.name));
      
      // Fallback: try to use the first available animation
      if (gltf.animations.length > 0 && mixer) {
        console.log('Using first available animation as fallback:', gltf.animations[0].name);
        const fallbackAction = mixer.clipAction(gltf.animations[0]);
        fallbackAction.play();
      } else {
        console.warn('No animations available in GLB file');
      }
    }

    // Center and scale the model
    const box = new THREE.Box3().setFromObject(model);
    const center = box.getCenter(new THREE.Vector3());
    const size = box.getSize(new THREE.Vector3());
    
    console.log('Model bounding box:', { center, size });
    
    // Center the model
    model.position.sub(center);
    
    // Scale the model to fit in view
    const maxDim = Math.max(size.x, size.y, size.z);
    const scale = 2 / maxDim;
    model.scale.setScalar(scale);
    
    console.log('Model positioned at:', model.position);
    console.log('Model scale:', model.scale);

    // Ensure model is visible
    model.visible = true;
    console.log('Model visibility set to:', model.visible);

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

  // State transition function
  function go(fromIndex: number, toIndex: number, duration: number = 1.0, easingFn: EasingFunction = easingFunctions.easeInOut): void {
    if (!stateActions.length || fromIndex < 0 || toIndex < 0 || fromIndex >= stateActions.length || toIndex >= stateActions.length) {
      console.warn('Invalid state indices for transition');
      return;
    }

    if (fromIndex === toIndex) {
      console.log('Same state, no transition needed');
      return;
    }

    // Cancel any active transition
    if (activeTransition) {
      activeTransition.isActive = false;
    }

    // Create new transition
    activeTransition = {
      fromIndex,
      toIndex,
      duration,
      easingFn,
      startTime: clock.getElapsedTime(),
      isActive: true
    };

    console.log(`Transitioning from State ${fromIndex} to State ${toIndex} over ${duration}s`);
  }

  // Position the camera
  camera.position.z = 5;

  // Animation loop
  function animate() {
    requestAnimationFrame(animate);

    const deltaTime = clock.getDelta();
    const elapsedTime = clock.getElapsedTime();

    // Update animation mixer
    if (mixer) {
      mixer.update(deltaTime);
    }

    // Handle active transition
    if (activeTransition && activeTransition.isActive) {
      const transitionProgress = (elapsedTime - activeTransition.startTime) / activeTransition.duration;
      
      if (transitionProgress >= 1.0) {
        // Transition complete
        const { fromIndex, toIndex } = activeTransition;
        
        // Set final weights
        stateActions[fromIndex].setEffectiveWeight(0);
        stateActions[toIndex].setEffectiveWeight(1);
        
        currentState = toIndex;
        activeTransition.isActive = false;
        activeTransition = null;
        
        console.log(`Transition complete. Now in State ${toIndex}`);
      } else {
        // Apply easing and blend weights
        const easedProgress = activeTransition.easingFn(transitionProgress);
        const fromWeight = 1 - easedProgress;
        const toWeight = easedProgress;
        
        stateActions[activeTransition.fromIndex].setEffectiveWeight(fromWeight);
        stateActions[activeTransition.toIndex].setEffectiveWeight(toWeight);
      }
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

  // Expose the go function globally for testing
  (window as any).go = go;
  (window as any).easingFunctions = easingFunctions;
  (window as any).currentState = () => currentState;
  (window as any).numStates = () => stateActions.length;

  console.log('State animation system ready!');
  console.log('Use go(fromIndex, toIndex, duration, easingFn) to transition between states');
  console.log('Available easing functions:', Object.keys(easingFunctions));
  console.log('Example: go(0, 1, 2.0, easingFunctions.easeInOut)');

  // Start the animation
  animate();

  // Note: Cleanup is handled by the browser when the page unloads
  // For more sophisticated cleanup, you might want to store references
  // and provide a cleanup method separately
}

// Standalone auto-init for production embeds
EmbedManager.autoInit(litusicalScene);
