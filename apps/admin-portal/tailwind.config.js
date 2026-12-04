import healthoraaPreset from '../../packages/ui/tailwind.preset.js';

/** @type {import('tailwindcss').Config} */
export default {
  presets: [healthoraaPreset],
  darkMode: 'class',
  theme: {
    extend: {
      colors: {
        aura: {
          canvas: 'rgb(var(--healthoraa-canvas) / <alpha-value>)',
          s1: 'rgb(var(--healthoraa-s1) / <alpha-value>)',
          s2: 'rgb(var(--healthoraa-s2) / <alpha-value>)',
          s3: 'rgb(var(--healthoraa-s3) / <alpha-value>)',
          line: 'rgb(var(--healthoraa-aura-line) / 0.12)',
          line2: 'rgb(var(--healthoraa-aura-line) / 0.28)',
        },
        frame: 'rgb(var(--healthoraa-frame) / <alpha-value>)',
        indigo: 'rgb(var(--healthoraa-indigo) / <alpha-value>)',
        blush: 'rgb(var(--healthoraa-blush) / <alpha-value>)',
        ink: 'rgb(var(--healthoraa-ink) / <alpha-value>)',
        coral: 'rgb(var(--healthoraa-coral) / <alpha-value>)',
        peach: {
          DEFAULT: 'rgb(var(--healthoraa-peach) / <alpha-value>)',
          ink: 'rgb(var(--healthoraa-peach-ink) / <alpha-value>)',
          soft: 'rgb(var(--healthoraa-peach-soft) / <alpha-value>)',
        },
        bubblegum: 'rgb(var(--healthoraa-bubblegum) / <alpha-value>)',
        mint: 'rgb(var(--healthoraa-mint) / <alpha-value>)',
        accent: {
          blue: 'rgb(var(--healthoraa-accent-blue) / <alpha-value>)',
          action: 'rgb(var(--healthoraa-accent-action) / <alpha-value>)',
          teal: 'rgb(var(--healthoraa-accent-teal) / <alpha-value>)',
          emerald: 'rgb(var(--healthoraa-accent-emerald) / <alpha-value>)',
          fern: 'rgb(var(--healthoraa-accent-fern) / <alpha-value>)',
          amber: 'rgb(var(--healthoraa-accent-amber) / <alpha-value>)',
          persimmon: 'rgb(var(--healthoraa-accent-persimmon) / <alpha-value>)',
          red: 'rgb(var(--healthoraa-accent-red) / <alpha-value>)',
          violet: 'rgb(var(--healthoraa-accent-violet) / <alpha-value>)',
          orange: 'rgb(var(--healthoraa-accent-orange) / <alpha-value>)',
          lilac: 'rgb(var(--healthoraa-accent-lilac) / <alpha-value>)',
          'blue-glow': 'rgb(var(--healthoraa-accent-blue) / 0.12)',
          'emerald-glow': 'rgb(var(--healthoraa-accent-fern) / 0.16)',
        },
        text: {
          primary: 'rgb(var(--healthoraa-text-primary) / <alpha-value>)',
          secondary: 'rgb(var(--healthoraa-text-secondary) / <alpha-value>)',
          muted: 'rgb(var(--healthoraa-text-muted) / <alpha-value>)',
        },
      },
    },
  },
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}', '../../packages/ui/src/**/*.{ts,tsx}'],
};
