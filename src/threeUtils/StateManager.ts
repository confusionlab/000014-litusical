import * as THREE from 'three';

/**
 * A reusable state manager that handles exponential easing between discrete states
 */
export class StateManager {
  private currentState: number = 0;
  private targetState: number = 0;
  private stateActions: THREE.AnimationAction[] = [];
  private speed: number = 1.0;

  constructor(
    stateActions: THREE.AnimationAction[],
    initialState: number = 0,
    speed: number = 1.0
  ) {
    this.stateActions = stateActions;
    this.currentState = initialState;
    this.targetState = initialState;
    this.speed = speed;
    
    // Set initial state
    this.setInitialState(initialState);
  }

  /**
   * Set the target state (can be called at any time)
   */
  setTargetState(targetState: number): void {
    const clampedTarget = Math.max(0, Math.min(targetState, this.stateActions.length - 1));
    this.targetState = clampedTarget;
    console.log(`Target state set to: ${this.targetState}`);
  }

  /**
   * Get the current interpolated state
   */
  getCurrentState(): number {
    return this.currentState;
  }

  /**
   * Get the target state
   */
  getTargetState(): number {
    return this.targetState;
  }

  /**
   * Set the interpolation speed
   */
  setSpeed(speed: number): void {
    this.speed = speed;
  }

  /**
   * Update the state interpolation (call this every frame)
   */
  update(deltaTime: number): void {
    if (this.stateActions.length === 0) return;

    // Calculate exponential interpolation factor
    const factor = 1 - Math.exp(-this.speed * deltaTime);
    
    // Interpolate current state towards target
    this.currentState = this.currentState + (this.targetState - this.currentState) * factor;
    
    // Update all state weights based on the interpolated position
    this.stateActions.forEach((action, index) => {
      const distance = Math.abs(index - this.currentState);
      
      if (distance < 1.0) {
        // Use smooth falloff for nearby states
        const weight = Math.max(0, 1 - distance);
        action.setEffectiveWeight(weight);
      } else {
        // Zero weight for distant states
        action.setEffectiveWeight(0);
      }
    });
  }

  /**
   * Set initial state weights
   */
  private setInitialState(stateIndex: number): void {
    if (this.stateActions.length === 0) return;
    
    const clampedIndex = Math.max(0, Math.min(stateIndex, this.stateActions.length - 1));
    
    // Zero all weights first
    this.stateActions.forEach(action => action.setEffectiveWeight(0));
    
    // Set the initial state weight
    if (this.stateActions[clampedIndex]) {
      this.stateActions[clampedIndex].setEffectiveWeight(1);
    }
    
    this.currentState = clampedIndex;
    this.targetState = clampedIndex;
  }

  /**
   * Get the number of available states
   */
  getStateCount(): number {
    return this.stateActions.length;
  }

  /**
   * Check if the current state is close to the target (within threshold)
   */
  isAtTarget(threshold: number = 0.01): boolean {
    return Math.abs(this.currentState - this.targetState) < threshold;
  }
}
