import type { Hero } from './outfit';
import { getSettings } from './storage';

// How hard the worlds are. Every hero has a usual grade, but any hero can play
// any grade: whoever loves Stephan does not have to be a pro.
export const grades=[
  {label:'Leicht',lives:6,bossHits:3,about:'Die Rettungsblase holt dich aus jeder Grube.'},
  {label:'Mittel',lives:5,bossHits:3,about:'Zwei Rettungsblasen je Welt.'},
  {label:'Schwer',lives:4,bossHits:4,about:'Mehr und schnellere Gegner.'},
  {label:'Profi',lives:3,bossHits:5,about:'Alles, was die Welten hergeben.'},
];
export const usualGrade:Record<Hero,number>={fiona:0,lea:1,vio:2,stephan:3};
export const gradeOf=(hero:Hero)=>getSettings().grades[hero]??usualGrade[hero];
