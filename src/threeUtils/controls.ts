import * as THREE from 'three';
import { EasingFunction } from './easing';

/**
 * Keyboard controls for state transitions
 */
export function setupKeyboardControls(
  stateActions: THREE.AnimationAction[],
  getCurrentState: () => number,
  goToState: (fromIndex: number, toIndex: number, duration?: number, easingFn?: EasingFunction) => void,
  easingFn: EasingFunction
): () => void {
  function onKeyDown(event: KeyboardEvent) {
    if (stateActions.length === 0) return;
    
    switch (event.key) {
      case 'ArrowUp':
        event.preventDefault();
        const nextState = (getCurrentState() + 1) % stateActions.length;
        goToState(getCurrentState(), nextState, 0.5, easingFn);
        console.log(`Arrow Up: Transitioning to State ${nextState}`);
        break;
        
      case 'ArrowDown':
        event.preventDefault();
        const prevState = getCurrentState() === 0 ? stateActions.length - 1 : getCurrentState() - 1;
        goToState(getCurrentState(), prevState, 0.5, easingFn);
        console.log(`Arrow Down: Transitioning to State ${prevState}`);
        break;
    }
  }

  window.addEventListener('keydown', onKeyDown);
  
  // Return cleanup function
  return () => {
    window.removeEventListener('keydown', onKeyDown);
  };
}
