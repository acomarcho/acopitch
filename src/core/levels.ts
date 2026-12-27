import type { Note } from './music';

export interface Level {
  readonly id: string;
  readonly title: string;
  /** The note this level introduces. Checkpoints have none. */
  readonly introduces?: Note;
  /** Every note that can be asked. */
  readonly notes: readonly [Note, ...Note[]];
  readonly questions: number;
}

export interface Unit {
  readonly title: string;
  readonly subtitle: string;
  readonly levels: ReadonlyArray<Level>;
}

/**
 * The major chord (DO MI SO) comes first: its notes blend with DO, so they are the easiest to
 * find by ear. The rest are then learned as neighbours of notes the student already knows.
 */
export const UNITS: ReadonlyArray<Unit> = [
  {
    title: 'The home chord',
    subtitle: 'Notes that blend with DO',
    levels: [
      { id: 'mi', title: 'MI', introduces: 'MI', notes: ['MI'], questions: 5 },
      { id: 'so', title: 'SO', introduces: 'SO', notes: ['MI', 'SO'], questions: 6 },
      {
        id: 'high-do',
        title: 'High DO',
        introduces: 'HIGH_DO',
        notes: ['MI', 'SO', 'HIGH_DO'],
        questions: 7,
      },
      { id: 'chord-check', title: 'Checkpoint', notes: ['MI', 'SO', 'HIGH_DO'], questions: 9 },
    ],
  },
  {
    title: 'Small steps',
    subtitle: 'The neighbours of MI',
    levels: [
      {
        id: 're',
        title: 'RE',
        introduces: 'RE',
        notes: ['MI', 'SO', 'HIGH_DO', 'RE'],
        questions: 8,
      },
      {
        id: 'fa',
        title: 'FA',
        introduces: 'FA',
        notes: ['MI', 'SO', 'HIGH_DO', 'RE', 'FA'],
        questions: 8,
      },
      {
        id: 'steps-check',
        title: 'Checkpoint',
        notes: ['MI', 'SO', 'HIGH_DO', 'RE', 'FA'],
        questions: 10,
      },
    ],
  },
  {
    title: 'The climb home',
    subtitle: 'The last notes before high DO',
    levels: [
      {
        id: 'la',
        title: 'LA',
        introduces: 'LA',
        notes: ['MI', 'SO', 'HIGH_DO', 'RE', 'FA', 'LA'],
        questions: 8,
      },
      {
        id: 'si',
        title: 'SI',
        introduces: 'SI',
        notes: ['MI', 'SO', 'HIGH_DO', 'RE', 'FA', 'LA', 'SI'],
        questions: 9,
      },
      {
        id: 'scale-check',
        title: 'Checkpoint',
        notes: ['MI', 'SO', 'HIGH_DO', 'RE', 'FA', 'LA', 'SI'],
        questions: 12,
      },
    ],
  },
];

export const LEVELS: ReadonlyArray<Level> = UNITS.flatMap((unit) => unit.levels);

export type Stars = 0 | 1 | 2 | 3;

/** Stars for first-try answers. No star means the level is not passed yet. */
export const starsFor = (correct: number, total: number): Stars => {
  const share = correct / total;
  return share >= 0.9 ? 3 : share >= 0.7 ? 2 : share >= 0.5 ? 1 : 0;
};

export type StarsByLevel = Readonly<Record<string, Stars>>;

type WithId = { readonly id: string };

/** The first level that is not passed yet, or undefined when all are. */
export const currentLevel = <L extends WithId>(
  levels: ReadonlyArray<L>,
  stars: StarsByLevel
): L | undefined => levels.find((level) => !stars[level.id]);

export const isUnlocked = <L extends WithId>(
  levels: ReadonlyArray<L>,
  level: L,
  stars: StarsByLevel
): boolean => Boolean(stars[level.id]) || level === currentLevel(levels, stars);

export const passedCount = (levels: ReadonlyArray<WithId>, stars: StarsByLevel): number =>
  levels.filter((level) => stars[level.id]).length;
