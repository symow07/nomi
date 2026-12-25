import { copilotMark } from '../../core/owner/brand.js';

/** Reuse the Copilot artwork at the nearest supported size, with a separate selector for agent icons. */
const SIZES = [14, 16, 18, 20, 22, 24, 28, 32] as const;
export const agentMark = (size: number, className = 'ni'): string => {
  const near = SIZES.reduce((a, b) => (Math.abs(b - size) < Math.abs(a - size) ? b : a));
  return copilotMark(near, className).replace(' data-mark="copilot"', ' data-mark="agent"');
};
