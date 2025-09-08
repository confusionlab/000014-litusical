/**
 * Scroll-based state management utilities for Three.js scenes
 * Provides IntersectionObserver functionality to trigger state changes based on scroll targets
 */

export interface ScrollTargetConfig {
  /** CSS selector for scroll target elements (default: '[id^="scroll-target-"]') */
  selector?: string;
  /** Intersection ratio threshold to trigger state change (default: 0.5) */
  threshold?: number;
  /** Function to call when a target becomes active */
  onTargetActive?: (index: number, element: HTMLElement) => void;
  /** Function to call when a target becomes inactive */
  onTargetInactive?: (index: number, element: HTMLElement) => void;
}

export class ScrollStateManager {
  private observer: IntersectionObserver | null = null;
  private config: ScrollTargetConfig;
  private currentActiveIndex: number | null = null;
  private targets: HTMLElement[] = [];

  constructor(config: ScrollTargetConfig = {}) {
    this.config = {
      selector: '[id^="scroll-target-"]',
      threshold: 0.5,
      ...config
    };
  }

  /**
   * Initialize the scroll observer and start watching for targets
   */
  init(): void {
    if (this.observer) {
      this.cleanup();
    }

    this.targets = Array.from(
      document.querySelectorAll(this.config.selector!)
    ) as HTMLElement[];

    if (this.targets.length === 0) {
      console.warn(`No scroll targets found with selector: ${this.config.selector}`);
      return;
    }

    this.observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          const element = entry.target as HTMLElement;
          const id = element.id;
          const match = id.match(/^scroll-target-(\d+)$/);
          
          if (!match) return;
          
          const index = parseInt(match[1], 10);
          
          if (entry.isIntersecting && entry.intersectionRatio >= this.config.threshold!) {
            if (this.currentActiveIndex !== index) {
              this.currentActiveIndex = index;
              this.config.onTargetActive?.(index, element);
            }
          } else if (!entry.isIntersecting) {
            if (this.currentActiveIndex === index) {
              this.currentActiveIndex = null;
              this.config.onTargetInactive?.(index, element);
            }
          }
        });
      },
      {
        threshold: [this.config.threshold!],
      }
    );

    this.targets.forEach((target) => {
      this.observer!.observe(target);
    });

    console.log(`ScrollStateManager initialized with ${this.targets.length} targets`);
  }

  /**
   * Get the currently active target index
   */
  getCurrentActiveIndex(): number | null {
    return this.currentActiveIndex;
  }

  /**
   * Get all observed targets
   */
  getTargets(): HTMLElement[] {
    return [...this.targets];
  }

  /**
   * Refresh the target list (useful if new targets are added dynamically)
   */
  refresh(): void {
    this.init();
  }

  /**
   * Clean up the observer
   */
  cleanup(): void {
    if (this.observer) {
      this.observer.disconnect();
      this.observer = null;
    }
    this.currentActiveIndex = null;
    this.targets = [];
  }
}

/**
 * Create a scroll state manager with a setTargetState callback
 */
export function createScrollStateManager(
  setTargetState: (index: number) => void,
  config: Omit<ScrollTargetConfig, 'onTargetActive'> = {}
): ScrollStateManager {
  return new ScrollStateManager({
    ...config,
    onTargetActive: (index) => {
      console.log(`Scroll target ${index} reached ${config.threshold || 0.5 * 100}% visibility`);
      setTargetState(index);
    },
    onTargetInactive: (index) => {
      console.log(`Scroll target ${index} left viewport`);
    }
  });
}

/**
 * Dev-only utility to create test scroll targets
 */
export function createDevScrollTargets(count: number = 10): void {
  if (!import.meta.env.DEV) return;

  // Remove existing dev targets
  const existingTargets = document.querySelectorAll('[id^="scroll-target-"]');
  existingTargets.forEach(target => target.remove());

  for (let i = 0; i < count; i++) {
    const block = document.createElement('div');
    block.id = `scroll-target-${i}`;
    block.style.width = '100vw';
    block.style.height = '100vh';
    block.style.display = 'flex';
    block.style.alignItems = 'center';
    block.style.justifyContent = 'center';
    block.style.fontSize = '24px';
    block.style.fontFamily = 'sans-serif';
    block.style.position = 'relative';
    block.style.boxSizing = 'border-box';
    block.style.border = '1px solid rgba(0,0,0,0.1)';
    // Alternate subtle backgrounds for visibility
    const hue = (i * 36) % 360;
    block.style.background = `hsl(${hue} 80% 90%)`;
    block.style.opacity = '0.1';
    block.textContent = `scroll-target-${i}`;
    document.body.appendChild(block);
  }

  console.log(`Created ${count} dev scroll targets`);
}
