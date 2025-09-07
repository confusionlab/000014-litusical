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
  let camera: THREE.PerspectiveCamera = new THREE.PerspectiveCamera(75, window.innerWidth / window.innerHeight, 0.1, 1000);
  const renderer = new THREE.WebGLRenderer({ antialias: true });

  // Set up the renderer
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.setClearColor(0x222222); // Dark gray background
  container.appendChild(renderer.domElement);

  // Lighting will be added after checking if GLB contains lights
  const lightIntensityDivisor = 1000; // Divide GLB light intensity by this amount

  // Add a test cube to verify rendering is working
  const testGeometry = new THREE.BoxGeometry(0.5, 0.5, 0.5);
  const testMaterial = new THREE.MeshBasicMaterial({ color: 0xff0000 });
  const testCube = new THREE.Mesh(testGeometry, testMaterial);
  testCube.position.set(2, 0, 0); // Position to the right of center
  scene.add(testCube);
  console.log('Added test cube at position:', testCube.position);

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
    
    console.log('Model added to scene. Scene children count:', scene.children.length);
    console.log('Model children count:', model.children.length);
    
    // Debug: List all objects in the model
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
    console.log('All objects in model:', allObjects);
    console.log('Animated objects:', animatedObjects);
    console.log('Lights in model:', lights);
    console.log('Cameras in model:', cameras);
    
    // Only add default lighting if no lights exist in the GLB
    if (lights.length === 0) {
      console.log('No lights found in GLB, adding default lighting');
      const ambientLight = new THREE.AmbientLight(0x404040, 0.6);
      scene.add(ambientLight);
      
      const directionalLight = new THREE.DirectionalLight(0xffffff, 0.8);
      directionalLight.position.set(1, 1, 1);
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
        }
      });
    }
    
    // Check if the model itself has animations
    console.log('Model animations:', model.animations ? model.animations.length : 'none');
    
    // Look for the Blender camera
    const blenderCamera = model.getObjectByName('Camera');
    if (blenderCamera && blenderCamera instanceof THREE.Camera) {
      console.log('Found Blender camera, using it instead of default camera');
      console.log('Blender camera position BEFORE assignment:', blenderCamera.position);
      console.log('Blender camera rotation BEFORE assignment:', blenderCamera.rotation);
      
      // Remove the default camera from the scene
      scene.remove(camera);
      
      // Use the Blender camera and preserve ALL its properties
      camera = blenderCamera as THREE.PerspectiveCamera;
      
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
    } else {
      console.log('No Blender camera found, using default camera');
      // Set default camera position only if no Blender camera
      camera.position.set(0, 0, 5);
      camera.lookAt(0, 0, 0);
      console.log('Set default camera position to (0, 0, 5)');
    }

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
      
      // Determine states from actual keyframe times on the first track
      const firstTrack = statesClip.tracks[0];
      const keyframeTimes = firstTrack?.times ?? [];
      const numStates = keyframeTimes.length;
      
      console.log('Creating', numStates, 'state clips from keyframes');
      console.log('Keyframe times:', keyframeTimes);
      
      // Create actions for each keyframe/state using the original clip
      for (let i = 0; i < numStates; i++) {
        const frameTime = keyframeTimes[i];
        
        // Use a cloned clip per state so each action is independent
        const action = mixer.clipAction(statesClip.clone());
        action.enabled = true;
        action.setLoop(THREE.LoopOnce, 1);
        action.clampWhenFinished = true;
        
        // Freeze action at the desired frame by playing with timeScale=0
        action.time = frameTime;
        action.timeScale = 0; // freeze
        action.play();
        
        // Start with zero weight; weights will be blended externally
        action.setEffectiveWeight(0);
        
        // Debug: Log keyframe data for this state
        console.log(`=== State ${i} Keyframe Analysis (time: ${frameTime}) ===`);
        const clip = action.getClip();
        console.log(`Clip: ${clip.name}, Duration: ${clip.duration}, Tracks: ${clip.tracks.length}`);
        
        clip.tracks.forEach((track, trackIndex) => {
          console.log(`Track ${trackIndex}: ${track.name}`);
          console.log(`  - Track type: ${track.constructor.name}`);
          console.log(`  - Times: [${track.times.slice(0, 5).join(', ')}${track.times.length > 5 ? '...' : ''}] (${track.times.length} total)`);
          console.log(`  - Values: [${track.values.slice(0, 10).join(', ')}${track.values.length > 10 ? '...' : ''}] (${track.values.length} total)`);
          
          // Determine the correct number of values per keyframe based on track type
          let valuesPerKeyframe = 1;
          if (track.name.includes('.position') || track.name.includes('.scale')) {
            valuesPerKeyframe = 3; // x, y, z
          } else if (track.name.includes('.quaternion')) {
            valuesPerKeyframe = 4; // x, y, z, w (quaternion)
          } else if (track.name.includes('.morphTargetInfluences')) {
            valuesPerKeyframe = track.values.length / track.times.length; // Variable based on morph targets
          }
          
          console.log(`  - Values per keyframe: ${valuesPerKeyframe}`);
          console.log(`  - Total keyframes: ${track.times.length}`);
          
          // Find the closest keyframe to our frame time
          let closestIndex = -1;
          let closestTime = Infinity;
          for (let j = 0; j < track.times.length; j++) {
            const timeDiff = Math.abs(track.times[j] - frameTime);
            if (timeDiff < closestTime) {
              closestTime = timeDiff;
              closestIndex = j;
            }
          }
          
          if (closestIndex >= 0) {
            const keyframeTime = track.times[closestIndex];
            const startValueIndex = closestIndex * valuesPerKeyframe;
            const endValueIndex = startValueIndex + valuesPerKeyframe;
            const keyframeValues = track.values.slice(startValueIndex, endValueIndex);
            
            console.log(`  - Closest keyframe to time ${frameTime}: index ${closestIndex}, time ${keyframeTime}`);
            console.log(`  - Keyframe values: [${keyframeValues.join(', ')}]`);
            
            // Show formatted values based on track type
            if (track.name.includes('.position')) {
              console.log(`  - Position at frame ${i}: x=${keyframeValues[0]}, y=${keyframeValues[1]}, z=${keyframeValues[2]}`);
            } else if (track.name.includes('.quaternion')) {
              console.log(`  - Rotation at frame ${i}: x=${keyframeValues[0]}, y=${keyframeValues[1]}, z=${keyframeValues[2]}, w=${keyframeValues[3]}`);
            } else if (track.name.includes('.scale')) {
              console.log(`  - Scale at frame ${i}: x=${keyframeValues[0]}, y=${keyframeValues[1]}, z=${keyframeValues[2]}`);
            } else if (track.name.includes('.morphTargetInfluences')) {
              console.log(`  - Morph targets at frame ${i}: [${keyframeValues.join(', ')}]`);
            }
          } else {
            console.log(`  - No keyframes found near time ${frameTime}`);
          }
        });
        
        stateActions.push(action);
        
        console.log(`Created State ${i} action:`, {
          name: action.getClip().name,
          frameTime: frameTime,
          weight: action.getEffectiveWeight(),
          enabled: action.enabled,
          time: action.time
        });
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
      
      console.log('State system ready. Total states:', stateActions.length);
      console.log('Initial state weights:', stateActions.map((action, i) => ({ state: i, weight: action.getEffectiveWeight() })));
      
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
    
    // Reset model position and scale first
    model.position.set(0, 0, 0);
    model.scale.set(1, 1, 1);
    
    // Center the model
    model.position.sub(center);
    
    // Scale the model to fit in view - make it more visible
    const maxDim = Math.max(size.x, size.y, size.z);
    let scale = 1;
    if (maxDim > 0) {
      scale = 3 / maxDim; // Increased scale factor for better visibility
    }
    model.scale.setScalar(scale);
    
    console.log('Model positioned at:', model.position);
    console.log('Model scale:', model.scale);
    console.log('Model visible:', model.visible);

    // Ensure model is visible and has proper materials
    model.visible = true;
    model.traverse((child) => {
      if (child instanceof THREE.Mesh) {
        child.visible = true;
        // If the mesh has no material or transparent material, give it a basic material
        if (!child.material || (child.material as THREE.Material).transparent) {
          child.material = new THREE.MeshLambertMaterial({ 
            color: 0x888888,
            transparent: false
          });
        }
        // Add wireframe for better visibility
        const wireframe = new THREE.LineSegments(
          new THREE.EdgesGeometry(child.geometry),
          new THREE.LineBasicMaterial({ color: 0x00ff00 })
        );
        child.add(wireframe);
      }
    });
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
    console.log('go() called with:', { fromIndex, toIndex, duration, stateActionsLength: stateActions.length });

    if (!stateActions.length) {
      console.warn('No state actions available. States may not have been created properly.');
      return;
    }

    if (fromIndex < 0 || toIndex < 0 || fromIndex >= stateActions.length || toIndex >= stateActions.length) {
      console.warn('Invalid state indices for transition. Available states: 0 to', stateActions.length - 1);
      return;
    }

    if (fromIndex === toIndex) {
      console.log('Same state, no transition needed');
      return;
    }

    // Cancel existing transition
    if (activeTransition && activeTransition.isActive) {
      console.log('Cancelling existing transition');
      activeTransition.isActive = false;
      activeTransition = null;
    }

    // Ensure both actions are frozen at their target frame and playing for evaluation
    stateActions[fromIndex].timeScale = 0;
    stateActions[toIndex].timeScale = 0;
    stateActions[fromIndex].play();
    stateActions[toIndex].play();

    // Initialize weights explicitly for directionality
    stateActions.forEach((a) => a.setEffectiveWeight(0));
    stateActions[fromIndex].setEffectiveWeight(1);
    stateActions[toIndex].setEffectiveWeight(0);
    console.log('Initialized weights:', {
      fromIndex,
      toIndex,
      fromWeight: stateActions[fromIndex].getEffectiveWeight(),
      toWeight: stateActions[toIndex].getEffectiveWeight()
    });

    // Create transition
    activeTransition = {
      fromIndex,
      toIndex,
      duration,
      easingFn,
      startTime: clock.getElapsedTime(),
      isActive: true
    };

    console.log(`Transitioning from State ${fromIndex} to State ${toIndex} over ${duration}s`);
    console.log('Current state actions:', stateActions.map((action, i) => ({ index: i, weight: action.getEffectiveWeight() })));
  }

  // Camera positioning is now handled in the model loading section above
  console.log('Final camera position:', camera.position);
  console.log('Final camera rotation:', camera.rotation);
  console.log('Camera type:', camera.constructor.name);

  // Animation loop
  function animate() {
    requestAnimationFrame(animate);

    const deltaTime = clock.getDelta();
    const elapsedTime = clock.getElapsedTime();

    // Update animation mixer
    if (mixer) {
      mixer.update(deltaTime);
    }

    // Rotate test cube to verify animation loop is working
    const testCube = scene.children.find(child => child instanceof THREE.Mesh && child.material && (child.material as THREE.MeshBasicMaterial).color.getHex() === 0xff0000);
    if (testCube) {
      testCube.rotation.y += 0.01;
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
        
        // Debug: Log weight changes every 10 frames
        if (Math.floor(transitionProgress * 100) % 10 === 0) {
          console.log(`Transition progress: ${(transitionProgress * 100).toFixed(1)}% - Weights: State ${activeTransition.fromIndex}=${fromWeight.toFixed(3)}, State ${activeTransition.toIndex}=${toWeight.toFixed(3)}`);
        }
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

  // Keyboard controls for state transitions
  function onKeyDown(event: KeyboardEvent) {
    if (stateActions.length === 0) return;
    
    switch (event.key) {
      case 'ArrowUp':
        event.preventDefault();
        const nextState = (currentState + 1) % stateActions.length;
        go(currentState, nextState, 0.5, easingFunctions.easeInOut);
        console.log(`Arrow Up: Transitioning to State ${nextState}`);
        break;
        
      case 'ArrowDown':
        event.preventDefault();
        const prevState = currentState === 0 ? stateActions.length - 1 : currentState - 1;
        go(currentState, prevState, 0.5, easingFunctions.easeInOut);
        console.log(`Arrow Down: Transitioning to State ${prevState}`);
        break;
    }
  }

  window.addEventListener('keydown', onKeyDown);

  // Expose the go function globally for testing
  (window as any).go = go;
  (window as any).easingFunctions = easingFunctions;
  (window as any).currentState = () => currentState;
  (window as any).numStates = () => stateActions.length;
  (window as any).debugStates = () => {
    console.log('State Debug Info:');
    console.log('- Total states:', stateActions.length);
    console.log('- Current state:', currentState);
    console.log('- Active transition:', activeTransition);
    console.log('- State weights:', stateActions.map((action, i) => ({ state: i, weight: action.getEffectiveWeight() })));
  };
  
  (window as any).testState = (stateIndex: number) => {
    if (stateIndex < 0 || stateIndex >= stateActions.length) {
      console.warn('Invalid state index. Available states: 0 to', stateActions.length - 1);
      return;
    }

    // Zero all weights
    stateActions.forEach((action) => action.setEffectiveWeight(0));

    // Freeze and play the requested state for evaluation
    const frameRate = 30;
    stateActions[stateIndex].timeScale = 0;
    stateActions[stateIndex].play();
    stateActions[stateIndex].setEffectiveWeight(1);

    // Force mixer update
    if (mixer) mixer.update(0.016);

    currentState = stateIndex;
    console.log(`Manually set to State ${stateIndex}`);
    console.log('State weights:', stateActions.map((action, i) => ({ state: i, weight: action.getEffectiveWeight() })));
  };
  
  (window as any).testAnimation = () => {
    console.log('Testing if animation works by playing the original clip...');
    if (mixer && stateActions.length > 0) {
      // Create a test action to play the full animation
      const testAction = mixer.clipAction(stateActions[0].getClip());
      testAction.reset();
      testAction.setLoop(THREE.LoopOnce, 1);
      testAction.clampWhenFinished = true;
      testAction.play();
      
      console.log('Playing test animation. Check if model moves...');
      
      // Stop after 2 seconds
      setTimeout(() => {
        testAction.stop();
        console.log('Test animation stopped');
      }, 2000);
    } else {
      console.warn('No mixer or actions available for testing');
    }
  };
  
  (window as any).testFrame = (frameNumber: number) => {
    console.log(`Testing frame ${frameNumber}...`);
    if (mixer && stateActions.length > 0) {
      const frameRate = 30;
      const frameTime = frameNumber / frameRate;

      // Zero all weights and stop evaluation on others
      stateActions.forEach((a) => {
        a.setEffectiveWeight(0);
      });

      // Use the first action's clip to evaluate a frozen pose at frameTime
      const a = stateActions[0];
      a.time = frameTime;
      a.timeScale = 0;
      a.play();
      a.setEffectiveWeight(1);

      if (mixer) mixer.update(0.016);
      console.log(`Set to frame ${frameNumber} (time: ${frameTime})`);
    } else {
      console.warn('No mixer or actions available for testing');
    }
  };
  
  (window as any).checkKeyframes = () => {
    console.log('Checking available keyframes in animation...');
    if (stateActions.length > 0) {
      const clip = stateActions[0].getClip();
      console.log('Animation clip:', clip.name);
      console.log('Duration:', clip.duration);
      console.log('Tracks:', clip.tracks.length);
      
      if (clip.tracks.length > 0) {
        const firstTrack = clip.tracks[0];
        console.log('First track:', firstTrack.name);
        console.log('Keyframe times:', firstTrack.times.slice(0, 10)); // First 10 keyframes
        console.log('Total keyframes:', firstTrack.times.length);
        
        // Check if our frame times match any keyframe times
        const frameRate = 30;
        for (let i = 0; i < 5; i++) {
          const frameTime = i / frameRate;
          const closestKeyframe = firstTrack.times.find(time => Math.abs(time - frameTime) < 0.001);
          console.log(`Frame ${i} (time ${frameTime}): closest keyframe at ${closestKeyframe || 'none'}`);
        }
      }
    } else {
      console.warn('No actions available for keyframe checking');
    }
  };

  console.log('State animation system ready!');
  console.log('Use go(fromIndex, toIndex, duration, easingFn) to transition between states');
  console.log('Available easing functions:', Object.keys(easingFunctions));
  console.log('Example: go(0, 1, 2.0, easingFunctions.easeInOut)');
  console.log('Keyboard controls: Arrow Up/Down to cycle through states');

  // Start the animation
  animate();

  // Note: Cleanup is handled by the browser when the page unloads
  // For more sophisticated cleanup, you might want to store references
  // and provide a cleanup method separately
}

// Standalone auto-init for production embeds
EmbedManager.autoInit(litusicalScene);
