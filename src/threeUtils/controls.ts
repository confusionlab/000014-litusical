import * as THREE from 'three';
import { EasingFunction } from './easing';

/**
 * Keyboard controls for state transitions using targetState system
 */
export function setupKeyboardControls(
  stateActions: THREE.AnimationAction[],
  getCurrentState: () => number,
  setTargetState: (targetState: number) => void
): () => void {
  let lastTargetState = 0; // Track the last target state to allow accumulation
  
  function onKeyDown(event: KeyboardEvent) {
    if (stateActions.length === 0) return;
    
    switch (event.key) {
      case 'ArrowUp':
        event.preventDefault();
        const nextTarget = Math.min(lastTargetState + 1, stateActions.length - 1);
        setTargetState(nextTarget);
        lastTargetState = nextTarget;
        console.log(`Arrow Up: Setting target state to ${nextTarget} (from current ${getCurrentState()})`);
        break;
        
      case 'ArrowDown':
        event.preventDefault();
        const prevTarget = Math.max(lastTargetState - 1, 0);
        setTargetState(prevTarget);
        lastTargetState = prevTarget;
        console.log(`Arrow Down: Setting target state to ${prevTarget} (from current ${getCurrentState()})`);
        break;
    }
  }

  window.addEventListener('keydown', onKeyDown);
  
  // Return cleanup function
  return () => {
    window.removeEventListener('keydown', onKeyDown);
  };
}
