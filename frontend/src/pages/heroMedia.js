export const HERO_VIDEO = 'https://designerstephen.github.io/public-assets/videos/serene-art-hero.mp4';

export const prefersReducedMotion = () => {
  try { return window.matchMedia('(prefers-reduced-motion: reduce)').matches; } catch { return false; }
};
