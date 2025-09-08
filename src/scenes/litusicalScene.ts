import * as THREE from 'three';
import { AssetManager } from '@managers/AssetManager';
import { EmbedManager } from '@managers/EmbedManager';
import {
  easingFunctions,
  StateTransition,
  loadGLBModel,
  analyzeModel,
  setupLighting,
  centerAndScaleModel,
  setupModelMaterials,
  createFallbackModel,
  setupCamera,
  handleCameraResize,
  findStatesClip,
  createStateActions,
  setInitialState,
  updateStateTransition,
  updateStateWeightsExponential,
  goToState,
  createDebugUtils,
  setupKeyboardControls,
  StateManager,
  createScrollStateManager,
  createDevScrollTargets
} from '../threeUtils';
import { CameraPanController, createCameraPanController, DEFAULT_CAMERA_PAN_CONFIG } from '../animation/cameraPan';

export default async function litusicalScene(container: HTMLElement, assets: AssetManager): Promise<void> {
  // Clear the container
  container.innerHTML = '';

  // Create a basic Three.js scene
  const scene = new THREE.Scene();
  const renderer = new THREE.WebGLRenderer({ antialias: true });

  // Set up the renderer
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.0;
  renderer.setSize(window.innerWidth, window.innerHeight);
  // Enable shadow mapping for proper light shadows (DISABLED FOR NOW)
  // renderer.shadowMap.enabled = true;
  // renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.setClearColor(0xffffff); // Dark gray background
  container.appendChild(renderer.domElement);

  // State management
  let model: THREE.Object3D | null = null;
  let mixer: THREE.AnimationMixer | null = null;
  let stateActions: THREE.AnimationAction[] = [];
  let stateManager: StateManager | null = null;
  let activeTransition: StateTransition | null = null;
  let camera: THREE.PerspectiveCamera;
  let cameraPanController: CameraPanController | null = null;
  let scrollStateManager: any = null;
  const clock = new THREE.Clock();

  // Load the GLB model
  try {
    model = await loadGLBModel(assets, 'animation.glb');
    scene.add(model);
    
    console.log('Model added to scene. Scene children count:', scene.children.length);
    console.log('Model children count:', model.children.length);
    
    // Analyze model contents
    const { allObjects, animatedObjects, lights, cameras } = analyzeModel(model);
    console.log('All objects in model:', allObjects);
    console.log('Animated objects:', animatedObjects);
    console.log('Lights in model:', lights);
    console.log('Cameras in model:', cameras);
    
    // Setup lighting
    setupLighting(scene, model);
    
    // Check if the model itself has animations
    console.log('Model animations:', model.animations ? model.animations.length : 'none');
    
    // Setup camera
    camera = setupCamera(scene, model);
    console.log('Final camera position:', camera.position);
    console.log('Final camera rotation:', camera.rotation);
    console.log('Camera type:', camera.constructor.name);

    // Initialize camera pan controller
    cameraPanController = createCameraPanController(camera, scene, {
      sensitivity: 0.0005,
      zDepth: -10,
      enableVerticalRotation: true,
      enableHorizontalRotation: true,
      maxVerticalAngle: Math.PI / 3,
      minVerticalAngle: -Math.PI / 3,
      enableGyroscope: true,
    });
    cameraPanController.enable();
    console.log('Camera pan controller initialized and enabled');

    // For now, we'll need to load the GLTF again to get animations
    // This is a limitation of the current modular approach - we need the full GLTF object
    const { GLTFLoader } = await import('three-stdlib');
    const loader = new GLTFLoader();
    const gltf = await loader.loadAsync(assets.resolve('animation.glb'));
    
    console.log('Available animations:', gltf.animations.map(clip => clip.name));
    
    // Redirect camera animation tracks to cameraTransform
    if (cameraPanController) {
      cameraPanController.redirectCameraAnimation(gltf);
      
      // Add cameraTransform to the model so animation mixer can find it
      const cameraTransform = cameraPanController.getCameraTransform();
      console.log('CameraTransform before adding to model:', {
        name: cameraTransform.name,
        parent: cameraTransform.parent?.name || 'none',
        position: cameraTransform.position,
        rotation: cameraTransform.rotation
      });
      
      if (cameraTransform.parent !== model) {
        // Remove from current parent and add to model
        if (cameraTransform.parent) {
          cameraTransform.parent.remove(cameraTransform);
        }
        model.add(cameraTransform);
        console.log('Added cameraTransform to model for animation binding');
        console.log('CameraTransform after adding to model:', {
          name: cameraTransform.name,
          parent: cameraTransform.parent?.name || 'none',
          modelChildren: model.children.map(child => child.name || 'unnamed')
        });
      }
    }

    // Initialize mixer AFTER cameraTransform is added to model
    mixer = new THREE.AnimationMixer(model);
    
    // Find the states clip and create state actions
    const statesClip = findStatesClip(gltf);
    
    if (statesClip && mixer) {
      stateActions = createStateActions(mixer, statesClip);
      stateManager = new StateManager(stateActions, 0, 0.7); // speed = 1.0 (5x slower)
    } else {
      throw new Error('No suitable animation clip found or mixer not available');
    }

    // Center and scale the model
    centerAndScaleModel(model);

    // Ensure model is visible and has proper materials
    setupModelMaterials(model);

    console.log('GLB model loaded successfully');
  } catch (error) {
    console.error('Error loading GLB model:', error);
    throw new Error('Failed to load GLB model. Camera animation requires a valid GLB file.');
  }

  // Target state management functions
  function setTargetState(newTargetState: number): void {
    if (stateManager) {
      stateManager.setTargetState(newTargetState);
    }
  }

  function getCurrentState(): number {
    return stateManager ? stateManager.getCurrentState() : 0;
  }

  // Initialize scroll state manager
  scrollStateManager = createScrollStateManager(setTargetState, {
    threshold: 0.5
  });
  scrollStateManager.init();

  // Create dev scroll targets in development mode
  if (import.meta.env.DEV) {
    createDevScrollTargets(10);
    // Refresh the scroll state manager to pick up the new targets
    setTimeout(() => {
      scrollStateManager.refresh();
    }, 100);
  }

  // Animation loop
  function animate() {
    requestAnimationFrame(animate);

    const deltaTime = clock.getDelta();
    const elapsedTime = clock.getElapsedTime();

    // Update animation mixer
    if (mixer) {
      mixer.update(deltaTime);
    }

    // Update camera pan controller
    if (cameraPanController) {
      cameraPanController.update();
    }

    // Update state manager (handles exponential easing)
    if (stateManager) {
      stateManager.update(deltaTime);
    }

    // Render the scene
    renderer.render(scene, camera);
  }

  // Handle window resize
  function onWindowResize() {
    handleCameraResize(camera);
    renderer.setSize(window.innerWidth, window.innerHeight);
  }

  window.addEventListener('resize', onWindowResize);

  // Setup keyboard controls
  const cleanupKeyboard = setupKeyboardControls(
    stateActions,
    getCurrentState,
    setTargetState
  );

  // Create debug utilities
  const debugUtils = createDebugUtils(
    stateActions,
    mixer,
    () => stateManager ? stateManager.getCurrentState() : 0,
    (state: number) => { 
      if (stateManager) {
        stateManager.setTargetState(state);
      }
    }
  );

  // Expose functions globally for testing
  (window as any).setTargetState = setTargetState;
  (window as any).getCurrentState = getCurrentState;
  (window as any).easingFunctions = easingFunctions;
  (window as any).currentState = () => stateManager ? stateManager.getCurrentState() : 0;
  (window as any).targetState = () => stateManager ? stateManager.getTargetState() : 0;
  (window as any).numStates = () => stateManager ? stateManager.getStateCount() : 0;
  (window as any).stateManager = stateManager;
  (window as any).debugStates = debugUtils.debugStates;
  (window as any).testState = debugUtils.testState;
  (window as any).testAnimation = debugUtils.testAnimation;
  (window as any).testFrame = debugUtils.testFrame;
  (window as any).checkKeyframes = debugUtils.checkKeyframes;
  
  // Expose scroll state manager for testing
  (window as any).scrollStateManager = scrollStateManager;
  (window as any).getCurrentScrollTarget = () => scrollStateManager?.getCurrentActiveIndex();
  (window as any).refreshScrollTargets = () => scrollStateManager?.refresh();
  
  // Expose camera pan controller for testing
  (window as any).cameraPan = cameraPanController;
  (window as any).enableCameraPan = () => cameraPanController?.enable();
  (window as any).disableCameraPan = () => cameraPanController?.disable();
  (window as any).resetCameraPan = () => cameraPanController?.reset();
  (window as any).cameraTransform = () => cameraPanController?.getCameraTransform();
  (window as any).cameraAnchor = () => cameraPanController?.getCameraAnchor();
  (window as any).enableGyroscope = () => cameraPanController?.enableGyroscope();
  (window as any).disableGyroscope = () => cameraPanController?.disableGyroscope();
  (window as any).isGyroscopeActive = () => cameraPanController?.isGyroscopeActive();
  (window as any).isGyroscopeSupported = () => cameraPanController?.isGyroscopeSupported();
  (window as any).requestGyroscopePermission = () => cameraPanController?.requestGyroscopePermissionPublic();
  (window as any).createStartButton = () => cameraPanController?.createStartButton();
  (window as any).resetGyroscopeBase = () => cameraPanController?.resetGyroscopeBase();

  console.log('State animation system ready!');
  console.log('Use go(fromIndex, toIndex, duration, easingFn) to transition between states');
  console.log('Available easing functions:', Object.keys(easingFunctions));
  console.log('Example: go(0, 1, 2.0, easingFunctions.easeInOut)');
  console.log('Keyboard controls: Arrow Up/Down to cycle through states');
  console.log('Camera pan controls: Hover mouse to rotate camera around anchor point');
  console.log('Camera pan debug: Use cameraPan, enableCameraPan(), disableCameraPan(), resetCameraPan(), cameraTransform(), cameraAnchor()');
  console.log('Gyroscope controls: Use enableGyroscope(), disableGyroscope(), isGyroscopeActive(), isGyroscopeSupported(), requestGyroscopePermission(), createStartButton(), resetGyroscopeBase()');

  // Start the animation
  animate();

  // Cleanup function for scroll state manager
  const cleanup = () => {
    if (scrollStateManager) {
      scrollStateManager.cleanup();
    }
    if (cleanupKeyboard) {
      cleanupKeyboard();
    }
    window.removeEventListener('resize', onWindowResize);
  };

  // Store cleanup function globally for manual cleanup if needed
  (window as any).cleanupScene = cleanup;

  // Note: Cleanup is handled by the browser when the page unloads
  // For more sophisticated cleanup, you might want to store references
  // and provide a cleanup method separately
}

// Standalone auto-init for production embeds
EmbedManager.autoInit(litusicalScene);