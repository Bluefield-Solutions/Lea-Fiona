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
  check:'M4 13l5 5L20 6',
  walk:'M13 5.4a1.6 1.6 0 1 0 0-.1 M12 9l-2 6 4 3 1 4 M10 15l-3 6 M12 9l4 3 3-1 M12 9l-4 2-1 3',
  note:'M12.500 3.400a1.300 1.300 0 0 1 2.600 0C15.600 6.600 20.400 7.600 20 13c-.1 1.300-1.300 1.300-1.300.2 0-2.400-1.600-3.500-3.600-3.900V17c0 6-10.600 6.200-10.600 1.400 0-3.600 4.700-5.400 8-3.700Z',
  dice:'M4 7l8-4 8 4v10l-8 4-8-4z M4 7l8 4 8-4 M12 11v10 M8 13.6v.1 M16 13.6v.1 M12 7v.1',
  house:'M3 11l9-8 9 8 M5.5 9.500V20h13V9.500 M10 20v-6h4v6',
  duo:'M10 8a3 3 0 1 1-6 0 3 3 0 1 1 6 0 M20 8a3 3 0 1 1-6 0 3 3 0 1 1 6 0 M2 20c0-7 10-7 10 0 M12 20c0-7 10-7 10 0',
  sum:'M12 3v6M9 6h6 M4 17h5 M15 14l5 5m0-5-5 5 M3 3h18v18H3z',
  wheel:'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0 M15.5 12a3.5 3.5 0 1 1-7 0 3.5 3.5 0 1 1 7 0',
  keys:'M9 6l-6 6 6 6M15 6l6 6-6 6',
  pen:'M4 20l1-5L16 4l4 4L9 19z M13 7l4 4',
  bin:'M5 7h14M9 7V4h6v3M7 7l1 13h8l1-13M10.5 11v5M13.5 11v5',
  heart:'M12 20C3 14 3 5 8 5c2 0 3.300 1.200 4 2.600C12.700 6.200 14 5 16 5c5 0 5 9-4 15Z',
  leap:'M4 20h16 M12 16V4m-6 6 6-6 6 6',
  flame:'M12 21c-5 0-7-3-7-6 0-4 4-5 4-10 4 2 4 5 4 7 1-1 1.500-2 1.500-3.500C18 11 19 13 19 15c0 3-2 6-7 6Z',
  lock:'M5 10h14v11H5z M8 10V7a4 4 0 0 1 8 0v3 M12 14v3',
};
const bodies=new Set<string>(['profile','album','bag','settings','volume','muted','clock','dice','house','duo','wheel','pen','bin','flame','lock']);
export function AdventureIcon({name}:{name:keyof typeof paths}){
  const solid=name==='score'||name==='pause'||name==='play'||name==='heart'||name==='note';
  // Closed shapes carry a soft body, open strokes stay strokes.
  const body=bodies.has(name);
  return <svg className="lf-icon" aria-hidden="true" viewBox="0 0 24 24" width="1.15em" height="1.15em"
    fill={solid||body?'currentColor':'none'} fillOpacity={body?.26:1} stroke={name==='score'?'#ffed97':'currentColor'}
    strokeWidth={solid?1.5:2.1} strokeLinecap="round" strokeLinejoin="round">
    <path d={paths[name]}/>
  </svg>;
}
