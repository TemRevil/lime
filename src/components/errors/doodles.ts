/*
  Hand-drawn icons from Oreo Doodle Icons by Nicole Tang
  https://github.com/oreo-design/doodle-icons  (MIT License, Copyright (c) 2026 Nicole Tang)
  Path data only, 48x48 grid, drawn with a 3.4 stroke. Only the three icons on the error pages' buttons are kept.
*/
export const DOODLES = {
  "home": ["M 8.5 24 C 13.5 18.6, 18.6 13.6, 24 9 C 29.4 13.6, 34.5 18.6, 39.5 24", "M 12 21.5 C 11.6 27.5, 11.7 33.6, 12.2 39.5 C 20 40.3, 28 40.2, 35.8 39.5 C 36.3 33.6, 36.4 27.5, 36 21.5", "M 20.5 39.5 C 20.3 35.7, 20.4 32.3, 21 29.5 C 23 29.2, 25 29.2, 27 29.5 C 27.6 32.3, 27.7 35.7, 27.5 39.5"],
  "refresh-cw": ["M 37.5 21.5 C 36.2 15, 30.8 10.8, 24.3 11 C 18.9 11.2, 14.4 14.4, 12.3 19", "M 31.5 21.8 C 33.6 21.9, 35.6 21.8, 37.7 21.5 C 38 19.4, 38.1 17.3, 38 15.2", "M 10.5 26.5 C 11.8 33, 17.2 37.2, 23.7 37 C 29.1 36.8, 33.6 33.6, 35.7 29", "M 16.5 26.2 C 14.4 26.1, 12.4 26.2, 10.3 26.5 C 10 28.6, 9.9 30.7, 10 32.8"],
  "arrow-left": ["M 38.5 24 C 29.5 23.8, 20 23.8, 10.5 24", "M 19 15.5 C 16 18.3, 13 21.1, 10.2 24 C 13 26.9, 16 29.7, 19 32.5"],
} as const satisfies Record<string, readonly string[]>;

export type DoodleName = keyof typeof DOODLES;
