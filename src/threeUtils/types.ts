import { EasingFunction } from './easing';

/**
 * Interface for state transitions
 */
export interface StateTransition {
  fromIndex: number;
  toIndex: number;
  duration: number;
  easingFn: EasingFunction;
  startTime: number;
  isActive: boolean;
}

/**
 * Configuration for model setup
 */
export interface ModelConfig {
  lightIntensityDivisor?: number;
  defaultScale?: number;
  fallbackMaterial?: {
    color: number;
    transparent: boolean;
  };
}

/**
 * Configuration for camera setup
 */
export interface CameraConfig {
  fov?: number;
  near?: number;
  far?: number;
  defaultPosition?: [number, number, number];
  defaultLookAt?: [number, number, number];
}
