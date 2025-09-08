import * as THREE from 'three';

/**
 * A reusable state manager that handles smooth ease-in/out transitions between discrete states
 * using a spring-damper (SmoothDamp) update. Targets can change at any time and the motion remains
 * smooth without popping, preserving classic ease-in and ease-out characteristics.
 */
export class StateManager {
  private currentState: number = 0;
  private targetState: number = 0;
  private stateActions: THREE.AnimationAction[] = [];
  // Smoothing params (SmoothDamp-style)
  private currentVelocity: number = 0;
  private smoothTime: number = 16// larger = slower response

  constructor(
    stateActions: THREE.AnimationAction[],
    initialState: number = 0,
    speed: number = 1.0
  ) {
    this.stateActions = stateActions;
    this.currentState = initialState;
    this.targetState = initialState;
    // For backwards compatibility, interpret the 3rd arg as smoothing time
    this.smoothTime = Math.max(0.0001, speed);
    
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
    // Keep API name but map to smoothing time (bigger value => slower)
    this.smoothTime = Math.max(0.0001, speed);
  }

  /**
   * Update the state interpolation (call this every frame)
   */
  update(deltaTime: number): void {
    if (this.stateActions.length === 0) return;
    if (!isFinite(deltaTime) || deltaTime <= 0) deltaTime = 0.000001;

    // SmoothDamp (critically damped spring) integration
    // Reference: Unity's Mathf.SmoothDamp implementation
    const omega = 2 / this.smoothTime; // natural frequency
    const x = omega * deltaTime;
    const exp = 1 / (1 + x + 0.48 * x * x + 0.235 * x * x * x);

    // Track difference and apply damping
    let change = this.currentState - this.targetState;
    const temp = (this.currentVelocity + omega * change) * deltaTime;
    this.currentVelocity = (this.currentVelocity - omega * temp) * exp;
    this.currentState = this.targetState + (change + temp) * exp;
    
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
