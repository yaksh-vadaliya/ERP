import { useDarkMode } from '../lib/theme.js';
import DotField from './reactbits/DotField.js';

/** A quiet field of dots that bends away from the pointer. */
export function AppBackground() {
  const dark = useDarkMode();
  return (
    <div className="app-backdrop" aria-hidden="true">
      <DotField
        lightMode={!dark}
        gradientFrom={dark ? '#6d5ae6' : '#8b7dff'}
        gradientTo={dark ? '#06b6d4' : '#22d3ee'}
        glowColor={dark ? '#4f46e5' : '#a5b4fc'}
        dotSpacing={18}
        opacity={dark ? 0.55 : 0.4}
        bulgeStrength={0.35}
        holdToZoom={false}
      />
    </div>
  );
}
