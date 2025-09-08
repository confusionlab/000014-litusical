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
}

/**
 * Camera pan controller that rotates the camera based on mouse position
 * with a configurable anchor point in front of the camera
 */
export class CameraPanController {
  private camera: THREE.Camera;
  private scene: THREE.Scene;
  private anchor: THREE.Object3D;
  private config: Required<CameraPanConfig>;
  private isEnabled: boolean = false;
  private mousePosition: THREE.Vector2 = new THREE.Vector2();
  private targetRotation: THREE.Euler = new THREE.Euler();
  private currentRotation: THREE.Euler = new THREE.Euler();
  private isMouseDown: boolean = false;
  private lastMousePosition: THREE.Vector2 = new THREE.Vector2();
  
  // Event listeners for cleanup
  private mouseMoveListener?: (event: MouseEvent) => void;
  private mouseDownListener?: (event: MouseEvent) => void;
  private mouseUpListener?: (event: MouseEvent) => void;
  private contextMenuListener?: (event: Event) => void;

  constructor(camera: THREE.Camera, scene: THREE.Scene, config: CameraPanConfig = {}) {
    this.camera = camera;
    this.scene = scene;
    
    // Set default configuration
    this.config = {
      sensitivity: config.sensitivity ?? 0.002,
      zDepth: config.zDepth ?? 5,
      enableVerticalRotation: config.enableVerticalRotation ?? true,
      enableHorizontalRotation: config.enableHorizontalRotation ?? true,
      maxVerticalAngle: config.maxVerticalAngle ?? Math.PI / 3,
      minVerticalAngle: config.minVerticalAngle ?? -Math.PI / 3,
      invertHorizontal: config.invertHorizontal ?? false,
      invertVertical: config.invertVertical ?? false,
    };

    // Create anchor object for rotation
    this.anchor = new THREE.Object3D();
    this.setupAnchor();
    
    // Initialize rotation values
    this.targetRotation.copy(this.camera.rotation);
    this.currentRotation.copy(this.camera.rotation);
  }

  /**
   * Setup the anchor object for camera rotation
   */
  private setupAnchor(): void {
    // Store original camera position relative to its parent
    const originalPosition = this.camera.position.clone();
    const originalRotation = this.camera.rotation.clone();
    const originalQuaternion = this.camera.quaternion.clone();
    
    // If camera has a parent, we need to handle it differently
    if (this.camera.parent) {
      // Create anchor as sibling to camera's parent
      this.camera.parent.add(this.anchor);
      
      // Position anchor at camera's world position
      this.anchor.position.copy(this.camera.getWorldPosition(new THREE.Vector3()));
      this.anchor.rotation.setFromQuaternion(this.camera.getWorldQuaternion(new THREE.Quaternion()));
      
      // Remove camera from its current parent and add to anchor
      this.camera.parent.remove(this.camera);
      this.anchor.add(this.camera);
      
      // Reset camera position relative to anchor
      this.camera.position.set(0, 0, 0);
      this.camera.rotation.set(0, 0, 0);
      this.camera.quaternion.set(0, 0, 0, 1);
    } else {
      // Camera has no parent, add anchor to scene
      this.scene.add(this.anchor);
      
      // Position anchor at camera's world position
      this.anchor.position.copy(this.camera.position);
      this.anchor.rotation.copy(this.camera.rotation);
      
      // Add camera to anchor
      this.anchor.add(this.camera);
      
      // Reset camera position relative to anchor
      this.camera.position.set(0, 0, 0);
      this.camera.rotation.set(0, 0, 0);
      this.camera.quaternion.set(0, 0, 0, 1);
    }
    
    // Position camera at the specified z-depth in front of the anchor
    this.camera.position.z = this.config.zDepth;
    
    console.log('Camera pan anchor setup complete');
    console.log('Anchor position:', this.anchor.position);
    console.log('Camera position relative to anchor:', this.camera.position);
  }

  /**
   * Enable camera pan controls
   */
  public enable(): void {
    if (this.isEnabled) return;
    
    this.isEnabled = true;
    this.setupEventListeners();
    console.log('Camera pan controls enabled');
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
   * Setup mouse event listeners
   */
  private setupEventListeners(): void {
    this.mouseMoveListener = (event: MouseEvent) => {
      if (!this.isEnabled || !this.isMouseDown) return;
      
      this.handleMouseMove(event);
    };

    this.mouseDownListener = (event: MouseEvent) => {
      if (!this.isEnabled) return;
      
      this.isMouseDown = true;
      this.lastMousePosition.set(event.clientX, event.clientY);
      event.preventDefault();
    };

    this.mouseUpListener = (event: MouseEvent) => {
      this.isMouseDown = false;
    };

    this.contextMenuListener = (event: Event) => {
      event.preventDefault();
    };

    // Add event listeners
    document.addEventListener('mousemove', this.mouseMoveListener);
    document.addEventListener('mousedown', this.mouseDownListener);
    document.addEventListener('mouseup', this.mouseUpListener);
    document.addEventListener('contextmenu', this.contextMenuListener);
  }

  /**
   * Remove mouse event listeners
   */
  private removeEventListeners(): void {
    if (this.mouseMoveListener) {
      document.removeEventListener('mousemove', this.mouseMoveListener);
    }
    if (this.mouseDownListener) {
      document.removeEventListener('mousedown', this.mouseDownListener);
    }
    if (this.mouseUpListener) {
      document.removeEventListener('mouseup', this.mouseUpListener);
    }
    if (this.contextMenuListener) {
      document.removeEventListener('contextmenu', this.contextMenuListener);
    }
  }

  /**
   * Handle mouse movement for camera rotation
   */
  private handleMouseMove(event: MouseEvent): void {
    const deltaX = event.clientX - this.lastMousePosition.x;
    const deltaY = event.clientY - this.lastMousePosition.y;

    // Apply sensitivity and inversion
    const horizontalDelta = deltaX * this.config.sensitivity * (this.config.invertHorizontal ? -1 : 1);
    const verticalDelta = deltaY * this.config.sensitivity * (this.config.invertVertical ? -1 : 1);

    // Update target rotation
    if (this.config.enableHorizontalRotation) {
      this.targetRotation.y -= horizontalDelta;
    }
    
    if (this.config.enableVerticalRotation) {
      this.targetRotation.x -= verticalDelta;
      
      // Clamp vertical rotation
      this.targetRotation.x = Math.max(
        this.config.minVerticalAngle,
        Math.min(this.config.maxVerticalAngle, this.targetRotation.x)
      );
    }

    this.lastMousePosition.set(event.clientX, event.clientY);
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

    // Apply rotation to anchor
    this.anchor.rotation.copy(this.currentRotation);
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
    this.anchor.rotation.set(0, 0, 0);
    console.log('Camera pan rotation reset');
  }

  /**
   * Get the anchor object (useful for debugging or advanced usage)
   */
  public getAnchor(): THREE.Object3D {
    return this.anchor;
  }

  /**
   * Cleanup resources and remove event listeners
   */
  public dispose(): void {
    this.disable();
    
    // Remove camera from anchor and restore to scene
    this.anchor.remove(this.camera);
    this.scene.add(this.camera);
    
    // Remove anchor from scene
    this.scene.remove(this.anchor);
    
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
};
