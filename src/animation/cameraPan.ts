import * as THREE from 'three';

/**
 * Configuration interface for camera pan behavior
 */
export interface CameraPanConfig {
  /** Sensitivity of mouse movement to camera rotation (default: 0.002) */
  sensitivity?: number;
  /** Z-depth of the rotation anchor point in front of the camera (default: 5) */
  zDepth?: number;
  /** Whether to enable vertical rotation (pitch) (default: true) */
  enableVerticalRotation?: boolean;
  /** Whether to enable horizontal rotation (yaw) (default: true) */
  enableHorizontalRotation?: boolean;
  /** Maximum vertical rotation angle in radians (default: Math.PI / 3) */
  maxVerticalAngle?: number;
  /** Minimum vertical rotation angle in radians (default: -Math.PI / 3) */
  minVerticalAngle?: number;
  /** Whether to invert horizontal rotation (default: false) */
  invertHorizontal?: boolean;
  /** Whether to invert vertical rotation (default: false) */
  invertVertical?: boolean;
  /** Whether to enable gyroscope controls for mobile (default: true) */
  enableGyroscope?: boolean;
  /** Gyroscope sensitivity multiplier (default: 1.0) */
  gyroscopeSensitivity?: number;
}

/**
 * Camera pan controller that rotates the camera based on mouse position
 * with a configurable anchor point in front of the camera
 */
export class CameraPanController {
  private camera: THREE.Camera;
  private scene: THREE.Scene;
  private cameraTransform: THREE.Object3D;
  private cameraAnchor: THREE.Object3D;
  private config: Required<CameraPanConfig>;
  private isEnabled: boolean = false;
  private mousePosition: THREE.Vector2 = new THREE.Vector2();
  private targetRotation: THREE.Euler = new THREE.Euler();
  private currentRotation: THREE.Euler = new THREE.Euler();
  private lastMousePosition: THREE.Vector2 = new THREE.Vector2();
  
  // Gyroscope state
  private gyroscopeSupported: boolean = false;
  private gyroscopeEnabled: boolean = false;
  private baseOrientation: THREE.Euler = new THREE.Euler();
  private currentOrientation: THREE.Euler = new THREE.Euler();
  
  // Event listeners for cleanup
  private mouseMoveListener?: (event: MouseEvent) => void;
  private orientationChangeListener?: (event: DeviceOrientationEvent) => void;

  constructor(camera: THREE.Camera, scene: THREE.Scene, config: CameraPanConfig = {}) {
    this.camera = camera;
    this.scene = scene;
    
    // Set default configuration
    this.config = {
      sensitivity: config.sensitivity ?? 0.001,
      zDepth: config.zDepth ?? 5,
      enableVerticalRotation: config.enableVerticalRotation ?? true,
      enableHorizontalRotation: config.enableHorizontalRotation ?? true,
      maxVerticalAngle: config.maxVerticalAngle ?? Math.PI / 3,
      minVerticalAngle: config.minVerticalAngle ?? -Math.PI / 3,
      invertHorizontal: config.invertHorizontal ?? false,
      invertVertical: config.invertVertical ?? false,
      enableGyroscope: config.enableGyroscope ?? true,
      gyroscopeSensitivity: config.gyroscopeSensitivity ?? 50.0,
    };

    // Create three-layer hierarchy: cameraTransform -> cameraAnchor -> camera
    this.cameraTransform = new THREE.Object3D();
    this.cameraTransform.name = 'cameraTransform';
    this.cameraAnchor = new THREE.Object3D();
    this.cameraAnchor.name = 'cameraAnchor';
    this.setupHierarchy();
    
    // Initialize rotation values
    this.targetRotation.set(0, 0, 0);
    this.currentRotation.set(0, 0, 0);
    
    // Check for gyroscope support
    this.checkGyroscopeSupport();
  }

  /**
   * Setup the three-layer hierarchy: cameraTransform -> cameraAnchor -> camera
   */
  private setupHierarchy(): void {
    // Store original camera world position and rotation
    const originalWorldPosition = this.camera.getWorldPosition(new THREE.Vector3());
    const originalWorldRotation = this.camera.getWorldQuaternion(new THREE.Quaternion());
    
    // Find the model that contains the camera (for animation binding)
    let modelParent = this.camera.parent;
    while (modelParent && modelParent !== this.scene) {
      if (modelParent.name && modelParent.name !== 'Camera') {
        break; // Found the model
      }
      modelParent = modelParent.parent;
    }
    
    // If camera has a parent, we need to handle it differently
    if (this.camera.parent) {
      // Create cameraTransform as sibling to camera's parent
      this.camera.parent.add(this.cameraTransform);
      
      // Position cameraTransform at camera's original world position
      this.cameraTransform.position.copy(originalWorldPosition);
      this.cameraTransform.rotation.setFromQuaternion(originalWorldRotation);
      
      // Remove camera from its current parent and add to hierarchy
      this.camera.parent.remove(this.camera);
      this.cameraTransform.add(this.cameraAnchor);
      this.cameraAnchor.add(this.camera);
      
    } else {
      // Camera has no parent, add cameraTransform to scene
      this.scene.add(this.cameraTransform);
      
      // Position cameraTransform at camera's original world position
      this.cameraTransform.position.copy(originalWorldPosition);
      this.cameraTransform.rotation.setFromQuaternion(originalWorldRotation);
      
      // Add camera to hierarchy
      this.cameraTransform.add(this.cameraAnchor);
      this.cameraAnchor.add(this.camera);
    }
    
    // Position cameraAnchor at zDepth units in front of cameraTransform
    this.cameraAnchor.position.set(0, 0, this.config.zDepth);
    this.cameraAnchor.rotation.set(0, 0, 0);
    
    // Position camera at -zDepth units behind cameraAnchor to maintain original position
    this.camera.position.set(0, 0, -this.config.zDepth);
    this.camera.rotation.set(0, 0, 0);
    this.camera.quaternion.set(0, 0, 0, 1);
    
    console.log('Camera pan hierarchy setup complete');
    console.log('Original camera world position:', originalWorldPosition);
    console.log('CameraTransform position:', this.cameraTransform.position);
    console.log('CameraAnchor position relative to CameraTransform:', this.cameraAnchor.position);
    console.log('Camera position relative to CameraAnchor:', this.camera.position);
    console.log('Final camera world position:', this.camera.getWorldPosition(new THREE.Vector3()));
    console.log('CameraTransform parent:', this.cameraTransform.parent?.name || 'scene');
  }

  /**
   * Enable camera pan controls
   */
  public enable(): void {
    if (this.isEnabled) return;
    
    this.isEnabled = true;
    this.setupEventListeners();
    console.log('Camera pan controls enabled');
    
    // Auto-enable gyroscope on mobile devices if supported
    if (this.gyroscopeSupported && this.config.enableGyroscope) {
      this.autoEnableGyroscope();
    }
  }

  /**
   * Auto-enable gyroscope with user interaction prompt
   */
  private autoEnableGyroscope(): void {
    // Create a start button for gyroscope permission
    this.createGyroscopeStartButton();
  }

  /**
   * Create a start button for gyroscope permission on mobile devices
   */
  private createGyroscopeStartButton(): void {
    // Check if we're on a mobile device
    const isMobile = /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(navigator.userAgent);
    if (!isMobile) {
      console.log('Not on mobile device, skipping gyroscope start button');
      return;
    }

    // Create the start button
    const startButton = document.createElement('button');
    startButton.textContent = 'Start Gyroscope Experience';
    startButton.style.cssText = `
      position: fixed;
      top: 50%;
      left: 50%;
      transform: translate(-50%, -50%);
      z-index: 10000;
      background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
      color: white;
      border: none;
      border-radius: 25px;
      padding: 20px 40px;
      font-size: 18px;
      font-weight: bold;
      cursor: pointer;
      box-shadow: 0 8px 32px rgba(0, 0, 0, 0.3);
      transition: all 0.3s ease;
      font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
    `;

    // Add hover effect
    startButton.addEventListener('mouseenter', () => {
      startButton.style.transform = 'translate(-50%, -50%) scale(1.05)';
      startButton.style.boxShadow = '0 12px 40px rgba(0, 0, 0, 0.4)';
    });

    startButton.addEventListener('mouseleave', () => {
      startButton.style.transform = 'translate(-50%, -50%) scale(1)';
      startButton.style.boxShadow = '0 8px 32px rgba(0, 0, 0, 0.3)';
    });

    // Handle button click
    startButton.addEventListener('click', async () => {
      console.log('Start button clicked, requesting gyroscope permission...');
      
      // Show loading state
      startButton.textContent = 'Requesting Permission...';
      startButton.style.opacity = '0.7';
      startButton.disabled = true;

      try {
        const success = await this.enableGyroscope();
        if (success) {
          console.log('Gyroscope enabled successfully');
          startButton.textContent = 'Gyroscope Active!';
          startButton.style.background = 'linear-gradient(135deg, #4CAF50 0%, #45a049 100%)';
          
          // Remove button after a short delay
          setTimeout(() => {
            startButton.remove();
          }, 1500);
        } else {
          console.log('Gyroscope permission denied, using mouse controls');
          startButton.textContent = 'Using Mouse Controls';
          startButton.style.background = 'linear-gradient(135deg, #ff9800 0%, #f57c00 100%)';
          
          // Remove button after a short delay
          setTimeout(() => {
            startButton.remove();
          }, 2000);
        }
      } catch (error) {
        console.error('Error enabling gyroscope:', error);
        startButton.textContent = 'Error - Using Mouse Controls';
        startButton.style.background = 'linear-gradient(135deg, #f44336 0%, #d32f2f 100%)';
        
        // Remove button after a short delay
        setTimeout(() => {
          startButton.remove();
        }, 2000);
      }
    });

    // Add button to the page
    document.body.appendChild(startButton);
    console.log('Gyroscope start button created for mobile device');
  }

  /**
   * Disable camera pan controls
   */
  public disable(): void {
    if (!this.isEnabled) return;
    
    this.isEnabled = false;
    this.removeEventListeners();
    console.log('Camera pan controls disabled');
  }

  /**
   * Check if gyroscope is supported and available
   */
  private checkGyroscopeSupport(): void {
    this.gyroscopeSupported = 'DeviceOrientationEvent' in window;
    
    if (this.gyroscopeSupported) {
      console.log('Gyroscope support detected');
    } else {
      console.log('Gyroscope not supported, using mouse controls only');
    }
  }

  /**
   * Request gyroscope permission (required on some devices)
   */
  private async requestGyroscopePermission(): Promise<boolean> {
    if (!this.gyroscopeSupported) return false;
    
    try {
      // Request permission for device orientation
      if ('requestPermission' in DeviceOrientationEvent) {
        console.log('Requesting gyroscope permission...');
        const permission = await (DeviceOrientationEvent as any).requestPermission();
        console.log('Gyroscope permission result:', permission);
        return permission === 'granted';
      }
      console.log('Gyroscope permission not required on this device');
      return true; // Permission not required
    } catch (error) {
      console.warn('Failed to request gyroscope permission:', error);
      return false;
    }
  }

  /**
   * Setup mouse and gyroscope event listeners
   */
  private setupEventListeners(): void {
    // Mouse event listener
    this.mouseMoveListener = (event: MouseEvent) => {
      if (!this.isEnabled || this.gyroscopeEnabled) return;
      
      this.handleMouseMove(event);
    };

    // Gyroscope event listener
    this.orientationChangeListener = (event: DeviceOrientationEvent) => {
      if (!this.isEnabled || !this.gyroscopeEnabled) return;
      
      this.handleOrientationChange(event);
    };

    // Add event listeners
    document.addEventListener('mousemove', this.mouseMoveListener);
    
    if (this.gyroscopeSupported && this.gyroscopeEnabled) {
      window.addEventListener('deviceorientation', this.orientationChangeListener);
      console.log('Gyroscope event listener added');
    }
  }

  /**
   * Remove mouse and gyroscope event listeners
   */
  private removeEventListeners(): void {
    if (this.mouseMoveListener) {
      document.removeEventListener('mousemove', this.mouseMoveListener);
    }
    if (this.orientationChangeListener) {
      window.removeEventListener('deviceorientation', this.orientationChangeListener);
    }
  }

  /**
   * Handle mouse movement for camera rotation
   */
  private handleMouseMove(event: MouseEvent): void {
    // Calculate mouse position relative to screen center
    const centerX = window.innerWidth / 2;
    const centerY = window.innerHeight / 2;
    
    const deltaX = event.clientX - centerX;
    const deltaY = event.clientY - centerY;

    // Apply sensitivity and inversion
    const horizontalDelta = deltaX * this.config.sensitivity * (this.config.invertHorizontal ? -1 : 1);
    const verticalDelta = deltaY * this.config.sensitivity * (this.config.invertVertical ? -1 : 1);

    // Update target rotation based on mouse position relative to screen center
    // Invert the rotation to work correctly with positive zDepth
    if (this.config.enableHorizontalRotation) {
      this.targetRotation.y = -horizontalDelta;
    }
    
    if (this.config.enableVerticalRotation) {
      this.targetRotation.x = -verticalDelta;
      
      // Clamp vertical rotation
      this.targetRotation.x = Math.max(
        this.config.minVerticalAngle,
        Math.min(this.config.maxVerticalAngle, this.targetRotation.x)
      );
    }
  }

  /**
   * Handle device orientation change for gyroscope control
   */
  private handleOrientationChange(event: DeviceOrientationEvent): void {
    if (!event.alpha && !event.beta && !event.gamma) return;

    // Convert device orientation to Euler angles
    const alpha = event.alpha ? THREE.MathUtils.degToRad(event.alpha) : 0; // Z-axis (yaw)
    const beta = event.beta ? THREE.MathUtils.degToRad(event.beta) : 0;   // X-axis (pitch)
    const gamma = event.gamma ? THREE.MathUtils.degToRad(event.gamma) : 0; // Y-axis (roll)

    // Set base orientation on first reading
    if (this.baseOrientation.x === 0 && this.baseOrientation.y === 0 && this.baseOrientation.z === 0) {
      this.baseOrientation.set(beta, alpha, gamma);
      console.log('Gyroscope base orientation set:', this.baseOrientation);
      return;
    }

    // Calculate relative orientation from base
    const relativeAlpha = alpha - this.baseOrientation.y;
    const relativeBeta = beta - this.baseOrientation.x;
    const relativeGamma = gamma - this.baseOrientation.z;

    // Apply sensitivity and inversion
    const sensitivity = this.config.sensitivity * this.config.gyroscopeSensitivity;
    
    if (this.config.enableHorizontalRotation) {
      this.targetRotation.y = -relativeAlpha * sensitivity * (this.config.invertHorizontal ? -1 : 1);
    }
    
    if (this.config.enableVerticalRotation) {
      this.targetRotation.x = -relativeBeta * sensitivity * (this.config.invertVertical ? -1 : 1);
      
      // Clamp vertical rotation
      this.targetRotation.x = Math.max(
        this.config.minVerticalAngle,
        Math.min(this.config.maxVerticalAngle, this.targetRotation.x)
      );
    }

    console.log('Gyroscope data:', {
      alpha: event.alpha,
      beta: event.beta,
      gamma: event.gamma,
      relativeAlpha: relativeAlpha * 180 / Math.PI,
      relativeBeta: relativeBeta * 180 / Math.PI,
      targetRotation: {
        x: this.targetRotation.x * 180 / Math.PI,
        y: this.targetRotation.y * 180 / Math.PI
      }
    });
  }

  /**
   * Update camera rotation (call this in your animation loop)
   */
  public update(): void {
    if (!this.isEnabled) return;

    // Smooth rotation interpolation
    this.currentRotation.x += (this.targetRotation.x - this.currentRotation.x) * 0.1;
    this.currentRotation.y += (this.targetRotation.y - this.currentRotation.y) * 0.1;
    this.currentRotation.z += (this.targetRotation.z - this.currentRotation.z) * 0.1;

    // Apply rotation to cameraAnchor
    this.cameraAnchor.rotation.copy(this.currentRotation);
  }

  /**
   * Set camera pan configuration
   */
  public setConfig(config: Partial<CameraPanConfig>): void {
    this.config = { ...this.config, ...config };
    console.log('Camera pan configuration updated:', this.config);
  }

  /**
   * Get current camera pan configuration
   */
  public getConfig(): Required<CameraPanConfig> {
    return { ...this.config };
  }

  /**
   * Reset camera rotation to initial state
   */
  public reset(): void {
    this.targetRotation.set(0, 0, 0);
    this.currentRotation.set(0, 0, 0);
    this.cameraAnchor.rotation.set(0, 0, 0);
    console.log('Camera pan rotation reset');
  }

  /**
   * Get the cameraTransform object (useful for debugging or advanced usage)
   */
  public getCameraTransform(): THREE.Object3D {
    return this.cameraTransform;
  }

  /**
   * Get the cameraAnchor object (useful for debugging or advanced usage)
   */
  public getCameraAnchor(): THREE.Object3D {
    return this.cameraAnchor;
  }

  /**
   * Enable gyroscope controls (requires user interaction on some devices)
   */
  public async enableGyroscope(): Promise<boolean> {
    if (!this.gyroscopeSupported || !this.config.enableGyroscope) {
      console.log('Gyroscope not supported or disabled');
      return false;
    }

    const hasPermission = await this.requestGyroscopePermission();
    if (hasPermission) {
      this.gyroscopeEnabled = true;
      
      // Add gyroscope event listener if not already added
      if (this.orientationChangeListener && this.isEnabled) {
        window.addEventListener('deviceorientation', this.orientationChangeListener);
        console.log('Gyroscope event listener added after permission granted');
      }
      
      console.log('Gyroscope controls enabled');
      return true;
    } else {
      console.log('Gyroscope permission denied');
      return false;
    }
  }

  /**
   * Request gyroscope permission manually (call this on user interaction)
   */
  public async requestGyroscopePermissionPublic(): Promise<boolean> {
    return await this.requestGyroscopePermission();
  }

  /**
   * Create gyroscope start button manually (for testing)
   */
  public createStartButton(): void {
    this.createGyroscopeStartButton();
  }

  /**
   * Disable gyroscope controls
   */
  public disableGyroscope(): void {
    this.gyroscopeEnabled = false;
    
    // Remove gyroscope event listener
    if (this.orientationChangeListener) {
      window.removeEventListener('deviceorientation', this.orientationChangeListener);
    }
    
    console.log('Gyroscope controls disabled');
  }

  /**
   * Reset gyroscope base orientation
   */
  public resetGyroscopeBase(): void {
    this.baseOrientation.set(0, 0, 0);
    console.log('Gyroscope base orientation reset');
  }

  /**
   * Set gyroscope sensitivity
   */
  public setGyroscopeSensitivity(sensitivity: number): void {
    this.config.gyroscopeSensitivity = sensitivity;
    console.log('Gyroscope sensitivity set to:', sensitivity);
  }

  /**
   * Get current gyroscope sensitivity
   */
  public getGyroscopeSensitivity(): number {
    return this.config.gyroscopeSensitivity;
  }

  /**
   * Check if gyroscope is currently enabled
   */
  public isGyroscopeActive(): boolean {
    return this.gyroscopeEnabled;
  }

  /**
   * Check if gyroscope is supported on this device
   */
  public isGyroscopeSupported(): boolean {
    return this.gyroscopeSupported;
  }

  /**
   * Redirect camera animation tracks to cameraTransform
   * This should be called after the camera pan controller is set up
   */
  public redirectCameraAnimation(gltf: any): void {
    if (!gltf || !gltf.animations) {
      console.warn('No GLTF animations found to redirect');
      return;
    }

    const cameraName = this.camera.name || 'Camera';
    console.log(`Redirecting camera animation tracks from '${cameraName}' to cameraTransform`);

    gltf.animations.forEach((clip: THREE.AnimationClip) => {
      clip.tracks.forEach((track: THREE.KeyframeTrack) => {
        // Check if this track targets the camera
        if (track.name.includes(cameraName)) {
          // Replace the camera name with cameraTransform in the track name
          const newTrackName = track.name.replace(cameraName, 'cameraTransform');
          track.name = newTrackName;
          console.log(`Redirected track: ${track.name}`);
        }
      });
    });

    console.log('Camera animation redirection complete');
    
    // Log cameraTransform keyframes for all states
    this.logCameraTransformKeyframes(gltf);
  }

  /**
   * Log cameraTransform keyframes for all available states
   */
  private logCameraTransformKeyframes(gltf: any): void {
    console.log('=== CameraTransform Keyframes Analysis ===');
    
    if (!gltf || !gltf.animations) {
      console.warn('No GLTF animations found for keyframe analysis');
      return;
    }

    // Find animation clips that contain cameraTransform tracks
    const cameraTransformClips = gltf.animations.filter((clip: THREE.AnimationClip) => 
      clip.tracks.some((track: THREE.KeyframeTrack) => track.name.includes('cameraTransform'))
    );

    if (cameraTransformClips.length === 0) {
      console.warn('No animation clips found with cameraTransform tracks');
      return;
    }

    cameraTransformClips.forEach((clip: THREE.AnimationClip, clipIndex: number) => {
      console.log(`\n--- Animation Clip ${clipIndex}: "${clip.name}" ---`);
      console.log(`Duration: ${clip.duration}s, Tracks: ${clip.tracks.length}`);

      // Find cameraTransform tracks
      const cameraTracks = clip.tracks.filter((track: THREE.KeyframeTrack) => 
        track.name.includes('cameraTransform')
      );

      if (cameraTracks.length === 0) {
        console.log('No cameraTransform tracks found in this clip');
        return;
      }

      // Get keyframe times from the first track (assuming all tracks have same timing)
      const firstTrack = cameraTracks[0];
      const keyframeTimes = firstTrack.times;
      const numStates = keyframeTimes.length;

      console.log(`Found ${numStates} keyframes (states) for cameraTransform`);
      console.log(`Keyframe times: [${Array.from(keyframeTimes).map(t => t.toFixed(3)).join(', ')}]`);

      // Analyze each state
      for (let stateIndex = 0; stateIndex < numStates; stateIndex++) {
        const frameTime = keyframeTimes[stateIndex];
        console.log(`\n  State ${stateIndex} (time: ${frameTime.toFixed(3)}s):`);

        // Extract position and rotation for this state
        let position = { x: 0, y: 0, z: 0 };
        let rotation = { x: 0, y: 0, z: 0, w: 1 };

        cameraTracks.forEach((track: THREE.KeyframeTrack) => {
          const valuesPerKeyframe = this.getValuesPerKeyframe(track);
          const startValueIndex = stateIndex * valuesPerKeyframe;
          const endValueIndex = startValueIndex + valuesPerKeyframe;
          const keyframeValues = track.values.slice(startValueIndex, endValueIndex);

          if (track.name.includes('.position')) {
            position = {
              x: keyframeValues[0] || 0,
              y: keyframeValues[1] || 0,
              z: keyframeValues[2] || 0
            };
          } else if (track.name.includes('.quaternion')) {
            rotation = {
              x: keyframeValues[0] || 0,
              y: keyframeValues[1] || 0,
              z: keyframeValues[2] || 0,
              w: keyframeValues[3] || 1
            };
          }
        });

        // Convert quaternion to Euler for easier reading
        const euler = new THREE.Euler().setFromQuaternion(new THREE.Quaternion(rotation.x, rotation.y, rotation.z, rotation.w));
        const eulerDegrees = {
          x: THREE.MathUtils.radToDeg(euler.x),
          y: THREE.MathUtils.radToDeg(euler.y),
          z: THREE.MathUtils.radToDeg(euler.z)
        };

        console.log(`    Position: x=${position.x.toFixed(3)}, y=${position.y.toFixed(3)}, z=${position.z.toFixed(3)}`);
        console.log(`    Rotation (Euler): x=${eulerDegrees.x.toFixed(1)}°, y=${eulerDegrees.y.toFixed(1)}°, z=${eulerDegrees.z.toFixed(1)}°`);
        console.log(`    Rotation (Quaternion): x=${rotation.x.toFixed(3)}, y=${rotation.y.toFixed(3)}, z=${rotation.z.toFixed(3)}, w=${rotation.w.toFixed(3)}`);
      }
    });

    console.log('\n=== End CameraTransform Keyframes Analysis ===');
  }

  /**
   * Get the number of values per keyframe for a given track
   */
  private getValuesPerKeyframe(track: THREE.KeyframeTrack): number {
    if (track.name.includes('.position') || track.name.includes('.scale')) {
      return 3; // x, y, z
    } else if (track.name.includes('.quaternion')) {
      return 4; // x, y, z, w
    } else if (track.name.includes('.morphTargetInfluences')) {
      return track.values.length / track.times.length; // Variable based on morph targets
    }
    return 1; // Default to 1 value per keyframe
  }

  /**
   * Cleanup resources and remove event listeners
   */
  public dispose(): void {
    this.disable();
    
    // Remove camera from hierarchy and restore to scene
    this.cameraAnchor.remove(this.camera);
    this.cameraTransform.remove(this.cameraAnchor);
    this.scene.add(this.camera);
    
    // Remove cameraTransform from scene
    this.scene.remove(this.cameraTransform);
    
    console.log('Camera pan controller disposed');
  }
}

/**
 * Factory function to create a camera pan controller with default settings
 */
export function createCameraPanController(
  camera: THREE.Camera, 
  scene: THREE.Scene, 
  config?: CameraPanConfig
): CameraPanController {
  return new CameraPanController(camera, scene, config);
}

/**
 * Default configuration for camera pan
 */
export const DEFAULT_CAMERA_PAN_CONFIG: CameraPanConfig = {
  sensitivity: 0.002,
  zDepth: 5,
  enableVerticalRotation: true,
  enableHorizontalRotation: true,
  maxVerticalAngle: Math.PI / 3,
  minVerticalAngle: -Math.PI / 3,
  invertHorizontal: false,
  invertVertical: false,
  enableGyroscope: true,
  gyroscopeSensitivity: 1.0,
};
