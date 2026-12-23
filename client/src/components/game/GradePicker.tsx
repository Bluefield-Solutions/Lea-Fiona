import { gradeOf, grades, usualGrade } from '../../game/grades';
import type { Hero } from '../../game/outfit';
import { heroList } from './HeroPick';

const nameOf = (hero: Hero) => heroList.find(h => h.id === hero)!.label;

/** Any hero, any grade. */
export function GradePicker({ hero, onPick }: { hero: Hero; onPick: (grade: number) => void }) {
  const now = gradeOf(hero);
  return <div className="lg-list" role="radiogroup" aria-label={`Schwierigkeit für ${nameOf(hero)}`}>
    {grades.map((g, i) => <button key={g.label} type="button" role="radio" aria-checked={i === now} data-testid={`grade-${i}`} onClick={() => onPick(i)}>
      <b>{g.label}{i === usualGrade[hero] && <em>üblich für {nameOf(hero)}</em>}</b>
      <span>{g.lives} Leben, {g.bossHits} Treffer für den Boss. {g.about}</span>
    </button>)}
    <p className="lf-tip">Gilt nur für {nameOf(hero)}. Welten, Sterne und Münzen bleiben, wie sie sind.</p>
  </div>;
}
