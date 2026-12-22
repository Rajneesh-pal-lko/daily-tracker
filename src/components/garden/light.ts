export type Light = 'morning' | 'day' | 'sunset' | 'night';
export const LIGHTS: Light[] = ['morning', 'day', 'sunset', 'night'];
export const LIGHT_NAMES: Record<Light, string> = { morning: 'Morning', day: 'Day', sunset: 'Sunset', night: 'Night' };
export const lightAt = (hour: number): Light => (hour >= 5 && hour < 9 ? 'morning' : hour >= 9 && hour < 17 ? 'day' : hour >= 17 && hour < 19 ? 'sunset' : 'night');

/** The colour of the light, and the far colours that the air mixes in. The sky itself is in globals.css. */
export const LOOKS: Record<Light, { tint: readonly [number, number, number]; peaks: [string, string]; hills: [string, string]; woods: [string, string]; haze: string; lamp: number }> = {
  morning: { tint: [1, 0.965, 0.9], peaks: ['#c9cbe8', '#b3b9dd'], hills: ['#b3cfc6', '#a0c4b6'], woods: ['#8dba9f', '#74a688'], haze: '#fff0d8', lamp: 0 },
  day: { tint: [1, 1, 1], peaks: ['#aecbe6', '#96b9da'], hills: ['#9fcbbd', '#8abfa8'], woods: ['#76b093', '#5c9b7a'], haze: '#eaf6ff', lamp: 0 },
  sunset: { tint: [0.96, 0.78, 0.76], peaks: ['#b08bbd', '#9a79ad'], hills: ['#93809f', '#7f7292'], woods: ['#6b6b86', '#58607a'], haze: '#ffc79a', lamp: 0.55 },
  night: { tint: [0.4, 0.48, 0.78], peaks: ['#38498a', '#2f3f78'], hills: ['#2b4270', '#263c66'], woods: ['#213a5a', '#1b314e'], haze: '#4a5ea6', lamp: 1 },
};
