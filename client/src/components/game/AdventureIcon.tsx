import React from 'react';

// Shared rounded strokes keep the controls legible across iOS and desktop.
const paths = {
  jump:'M4 19h3q7 0 7-7V4m-6 6 6-6 6 6',
  dash:'M4 5l7 7-7 7m9-14 7 7-7 7',
  down:'M5 9l7 7 7-7',
  grapple:'M4 20 18 6M10 5h9v9',
  left:'M15 5l-7 7 7 7',
  right:'M9 5l7 7-7 7',
  profile:'M16 8a4 4 0 1 1-8 0 4 4 0 1 1 8 0 M4 21c0-9 16-9 16 0Z',
  album:'M12 6Q7 3 2 5v14q5-2 10 1 5-3 10-1V5q-5-2-10 1v14 M5 9l4 1 M15 10l4-1',
  bag:'M4 8h16l1 13H3Z M8 10V7a4 4 0 0 1 8 0v3 M10 15l2 2 3-3',
  settings:'M3 7h3m6 0h9M3 17h9m6 0h3 M12 7a3 3 0 1 1-6 0 3 3 0 1 1 6 0 M18 17a3 3 0 1 1-6 0 3 3 0 1 1 6 0',
  volume:'M3 9h4l5-5v16l-5-5H3Z M16 9q3 3 0 6 M19 5q6 7 0 14',
  muted:'M3 9h4l5-5v16l-5-5H3Z M16 10l5 5m0-5-5 5',
  expand:'M9 4H4v5m11-5h5v5M4 15v5h5m6 0h5v-5',
  shrink:'M4 9h5V4m6 0v5h5M4 15h5v5m6 0v-5h5',
  pause:'M7 5h3v14H7zM14 5h3v14h-3z',
  play:'M7 4v16l12-8z',
  score:'M12 2l3 6.3 7 1-5 4.9 1.2 7-6.2-3.3-6.2 3.3L7 14 2 9.3l7-1z',
  clock:'M21 13a9 9 0 1 1-18 0 9 9 0 1 1 18 0M12 8v5l3 2M10 1h4',
  lock:'M5 10h14v11H5z M8 10V7a4 4 0 0 1 8 0v3 M12 14v3',
};
export function AdventureIcon({name}:{name:keyof typeof paths}){
  const solid=name==='score'||name==='pause'||name==='play';
  return <svg className="lf-icon" aria-hidden="true" viewBox="0 0 24 24" width="1.15em" height="1.15em"
    fill={solid?'currentColor':'none'} stroke={name==='score'?'#ffed97':'currentColor'}
    strokeWidth={solid?1.5:2.1} strokeLinecap="round" strokeLinejoin="round">
    <path d={paths[name]}/>
  </svg>;
}
