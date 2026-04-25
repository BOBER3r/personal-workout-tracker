import '@testing-library/jest-dom/vitest';

// Recharts ResponsiveContainer uses ResizeObserver which is not available in jsdom.
// Provide a minimal stub so chart tests don't throw.
global.ResizeObserver = class ResizeObserver {
  observe() {}
  unobserve() {}
  disconnect() {}
};
