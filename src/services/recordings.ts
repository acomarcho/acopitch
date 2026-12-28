import type { Recorded } from '@/core/piano';

/**
 * A grand piano, made ready by scripts/make-piano.py. Each one is a web address in browsers and
 * a bundled file on phones. The bundler needs every path spelled out.
 */
export const RECORDINGS: Record<Recorded, number | string> = {
  42: require('../../assets/piano/42.mp3'),
  45: require('../../assets/piano/45.mp3'),
  48: require('../../assets/piano/48.mp3'),
  51: require('../../assets/piano/51.mp3'),
  54: require('../../assets/piano/54.mp3'),
  57: require('../../assets/piano/57.mp3'),
  60: require('../../assets/piano/60.mp3'),
  63: require('../../assets/piano/63.mp3'),
  66: require('../../assets/piano/66.mp3'),
  69: require('../../assets/piano/69.mp3'),
  72: require('../../assets/piano/72.mp3'),
  75: require('../../assets/piano/75.mp3'),
  78: require('../../assets/piano/78.mp3'),
  81: require('../../assets/piano/81.mp3'),
  84: require('../../assets/piano/84.mp3'),
};
