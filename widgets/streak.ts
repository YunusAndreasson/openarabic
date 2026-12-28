import { widgetDesign } from '../constants/widgetEdition';

export interface StudyStreakFace {
  generation: string;
  summary?: string;
  preview?: boolean;
  timeless?: boolean;
  date: string;
  count: number;
  best?: string;
  done: boolean;
  status: string;
  shortStatus: string;
  unit: string;
  week: { date: string; label: string; active: boolean }[];
  design?: typeof widgetDesign;
}

export const streakSeed: StudyStreakFace = {
  generation: '',
  date: '',
  count: 0,
  done: false,
  status: 'Open Arabic to refresh',
  shortStatus: 'Open Arabic',
  unit: 'Study streak',
  week: [],
  design: widgetDesign,
};
