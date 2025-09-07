import * as THREE from 'three';
import { GLTF } from 'three-stdlib';
import { StateTransition, EasingFunction } from './types';
import { easingFunctions } from './easing';

/**
 * Find the states animation clip from GLTF animations
 */
export function findStatesClip(gltf: GLTF): THREE.AnimationClip | null {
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
  
  return statesClip;
}

/**
 * Create state actions from animation clip
 */
export function createStateActions(mixer: THREE.AnimationMixer, statesClip: THREE.AnimationClip): THREE.AnimationAction[] {
  const stateActions: THREE.AnimationAction[] = [];
  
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
    logKeyframeAnalysis(action, i, frameTime);
    
    stateActions.push(action);
    
    console.log(`Created State ${i} action:`, {
      name: action.getClip().name,
      frameTime: frameTime,
      weight: action.getEffectiveWeight(),
      enabled: action.enabled,
      time: action.time
    });
  }
  
  return stateActions;
}

/**
 * Log detailed keyframe analysis for debugging
 */
function logKeyframeAnalysis(action: THREE.AnimationAction, stateIndex: number, frameTime: number): void {
  console.log(`=== State ${stateIndex} Keyframe Analysis (time: ${frameTime}) ===`);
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
        console.log(`  - Position at frame ${stateIndex}: x=${keyframeValues[0]}, y=${keyframeValues[1]}, z=${keyframeValues[2]}`);
      } else if (track.name.includes('.quaternion')) {
        console.log(`  - Rotation at frame ${stateIndex}: x=${keyframeValues[0]}, y=${keyframeValues[1]}, z=${keyframeValues[2]}, w=${keyframeValues[3]}`);
      } else if (track.name.includes('.scale')) {
        console.log(`  - Scale at frame ${stateIndex}: x=${keyframeValues[0]}, y=${keyframeValues[1]}, z=${keyframeValues[2]}`);
      } else if (track.name.includes('.morphTargetInfluences')) {
        console.log(`  - Morph targets at frame ${stateIndex}: [${keyframeValues.join(', ')}]`);
      }
    } else {
      console.log(`  - No keyframes found near time ${frameTime}`);
    }
  });
}

/**
 * Set initial state for the animation system
 */
export function setInitialState(stateActions: THREE.AnimationAction[]): number {
  let currentState = 0;
  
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
  
  return currentState;
}

/**
 * Create a state transition
 */
export function createStateTransition(
  fromIndex: number,
  toIndex: number,
  duration: number,
  easingFn: EasingFunction,
  startTime: number
): StateTransition {
  return {
    fromIndex,
    toIndex,
    duration,
    easingFn,
    startTime,
    isActive: true
  };
}

/**
 * Update state transition progress
 */
export function updateStateTransition(
  activeTransition: StateTransition,
  stateActions: THREE.AnimationAction[],
  elapsedTime: number
): { isComplete: boolean; currentState: number } {
  const transitionProgress = (elapsedTime - activeTransition.startTime) / activeTransition.duration;
  
  if (transitionProgress >= 1.0) {
    // Transition complete
    const { fromIndex, toIndex } = activeTransition;
    
    // Set final weights
    stateActions[fromIndex].setEffectiveWeight(0);
    stateActions[toIndex].setEffectiveWeight(1);
    
    console.log(`Transition complete. Now in State ${toIndex}`);
    return { isComplete: true, currentState: toIndex };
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
    
    return { isComplete: false, currentState: activeTransition.fromIndex };
  }
}

/**
 * Transition between states
 */
export function goToState(
  fromIndex: number,
  toIndex: number,
  stateActions: THREE.AnimationAction[],
  duration: number = 1.0,
  easingFn: EasingFunction = easingFunctions.easeInOut,
  startTime: number
): StateTransition | null {
  console.log('go() called with:', { fromIndex, toIndex, duration, stateActionsLength: stateActions.length });

  if (!stateActions.length) {
    console.warn('No state actions available. States may not have been created properly.');
    return null;
  }

  if (fromIndex < 0 || toIndex < 0 || fromIndex >= stateActions.length || toIndex >= stateActions.length) {
    console.warn('Invalid state indices for transition. Available states: 0 to', stateActions.length - 1);
    return null;
  }

  if (fromIndex === toIndex) {
    console.log('Same state, no transition needed');
    return null;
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
  const transition = createStateTransition(fromIndex, toIndex, duration, easingFn, startTime);

  console.log(`Transitioning from State ${fromIndex} to State ${toIndex} over ${duration}s`);
  console.log('Current state actions:', stateActions.map((action, i) => ({ index: i, weight: action.getEffectiveWeight() })));
  
  return transition;
}

/**
 * Debug utilities for testing states
 */
export function createDebugUtils(
  stateActions: THREE.AnimationAction[],
  mixer: THREE.AnimationMixer | null,
  getCurrentState: () => number,
  setCurrentState: (state: number) => void
) {
  return {
    testState: (stateIndex: number) => {
      if (stateIndex < 0 || stateIndex >= stateActions.length) {
        console.warn('Invalid state index. Available states: 0 to', stateActions.length - 1);
        return;
      }

      // Zero all weights
      stateActions.forEach((action) => action.setEffectiveWeight(0));

      // Freeze and play the requested state for evaluation
      stateActions[stateIndex].timeScale = 0;
      stateActions[stateIndex].play();
      stateActions[stateIndex].setEffectiveWeight(1);

      // Force mixer update
      if (mixer) mixer.update(0.016);

      setCurrentState(stateIndex);
      console.log(`Manually set to State ${stateIndex}`);
      console.log('State weights:', stateActions.map((action, i) => ({ state: i, weight: action.getEffectiveWeight() })));
    },
    
    testAnimation: () => {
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
    },
    
    testFrame: (frameNumber: number) => {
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
    },
    
    checkKeyframes: () => {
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
    },
    
    debugStates: () => {
      console.log('State Debug Info:');
      console.log('- Total states:', stateActions.length);
      console.log('- Current state:', getCurrentState());
      console.log('- State weights:', stateActions.map((action, i) => ({ state: i, weight: action.getEffectiveWeight() })));
    }
  };
}
