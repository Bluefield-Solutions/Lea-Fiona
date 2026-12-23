import type { ThemeName } from '../constants';

// Written music for the twenty worlds, the title and the shop. Nothing is
// recorded: band.ts plays the notes once and the result is looped.
//
// Tunes are written in steps of the scale, one sign per eighth note:
//   1..7 a step, ' an octave up, , an octave down, # half a tone up,
//   - hold the note, . be silent, | end of the bar.
// Chords are steps of the scale too: one or two per bar, M makes the third major.
export type Voice='marimba'|'kalimba'|'flute'|'whistle'|'glock'|'musicbox'|'steelpan'|'epiano'|'harp'|'harmonica'|'brass'|'lead'
  |'clarinet'|'xylo'|'harpsi'|'organ'|'horn'|'theremin'|'vibes'|'guitar'|'glass'|'strings'|'choir'|'synthpad'|'bubble';
export type Bass='upright'|'electric'|'synth'|'tuba'|'drone';
export interface Song {
  /** MIDI note of step 1 in the bass. */ key:number;
  scale:keyof typeof SCALES; bpm:number;
  /** Eighth notes in a bar: 8, or 6 for a waltz. */ bar:6|8;
  /** Share of a beat the second eighth comes late. */ swing?:number;
  tune:string;chords:string;bridge:string;bridgeChords:string;
  lead:Voice;answer:Voice;comp:Voice;pad:Voice;bass:Bass;
  /** One sign per eighth: 1 root, 5 fifth, 3 third, 8 octave, - hold, . rest. */ bassline:string;
  /** One sign per sixteenth: x chord, o soft chord, 1..4 single notes of the chord, . rest. */ strum:string;
  /** One sign per sixteenth, x loud, o soft. */ drums:Partial<Record<Drum,string>>;
  /** Octaves the tune lies above the bass. */ high?:number;
}
export type Drum='kick'|'snare'|'brush'|'hat'|'open'|'shaker'|'conga'|'low'|'tom'|'clap'|'wood'|'triangle'|'tamb'|'timpani'|'stick';
export const SCALES={
  major:[0,2,4,5,7,9,11],minor:[0,2,3,5,7,8,10],dorian:[0,2,3,5,7,9,10],lydian:[0,2,4,6,7,9,11],mixolydian:[0,2,4,5,7,9,10],
};

export type SongName=ThemeName|'title'|'shop'|'concert1'|'concert2'|'concert3'|'concert4';
export const SONGS:Record<SongName,Song>={
  // The girls' own tune: a call upwards, an answer downwards.
  title:{key:48,scale:'major',bpm:112,bar:8,
    tune:"1 - 3 5 - - 3 5|6 - 5 3 - - . .|4 - 6 1' - - 7 6|5 - - - - . 5 5|1' - 7 6 5 - 3 5|6 - 5 4 3 - 1 .|2 - 3 4 - 3 2 7,|1 - - - - - . .",chords:'1 6 4 5 1 6 5 1',
    bridge:"6 - 6 5 4 - 6 -|5 - 5 4 2 - 5 -|3 - 5 7 - - 5 3|6 - - - - - . .|1' - 1' 7 6 - 4 6|5 - 7 2' - - 7 5|1' - - 3' - 2' 1' -|2' - - 7 - - 5 .",bridgeChords:'4 5 3 6 4 5 1 5',
    lead:'whistle',answer:'glock',comp:'guitar',pad:'strings',bass:'upright',bassline:'1 - . 5 1 - 5 .',strum:'x...o.x.x...o.x.',
    drums:{kick:'x.......x.......',brush:'....x.......x...',shaker:'x.o.x.o.x.o.x.o.',triangle:'x...............'}},
  shop:{key:46,scale:'major',bpm:108,bar:8,swing:.16,
    tune:"5 . 3 . 5 6 . 5|3 . 1 . 2 - . .|4 . 2 . 4 5 . 4|2 . 7, . 1 - . .|5 . 3 . 5 6 . 1'|3' . 1' . 6 - . .|2' . 1' 6 7 . 5 .|1' . . 5 1 . . .",chords:'1 1/5 2/5 5/1 1 6 2/5 1',
    bridge:"6 . 6 5 4 . . 4|5 . 5 4 3 . . 3|4 . 4 3 2 . 4 .|3 5 . 5 5 - . .|6 . 6 5 4 . . 6|1' . 1' 7 6 . . 3|2 . 4 . 6 . 4 .|5 . 5 . 5 . . .",bridgeChords:'4 1 2 1 4 6 2 5',
    lead:'vibes',answer:'clarinet',comp:'guitar',pad:'organ',bass:'upright',bassline:'1 . 3 . 5 . 3 .',strum:'....x.......x...',
    drums:{kick:'x.......x.......',brush:'....x.......x...',hat:'x...x.o.x...x.o.',wood:'......o.......o.'}},
  // Four songs to run and jump along to, see concert.ts.
  concert1:{key:45,scale:'major',bpm:112,bar:8,
    tune:"1 . 3 . 5 . 5 6|5 . 3 . 1 - . .|4 . 4 5 6 . 4 .|5 - 3 . 5 . . .|1 . 3 . 5 . 5 6|1' . 6 . 5 - . 3|4 3 2 . 5 . 4 2|1 . 1 . 1 - . .",chords:'1 1 4 1 1 6/1 2/5 1',
    bridge:"1' . 1' 6 . 5 6 .|1' . 1' 6 . 5 3 .|4 . 4 6 . 5 4 .|5 . 6 . 7 . . .|1' . 1' 6 . 5 6 .|3' . 2' 1' . 6 5 .|6 . 5 4 . 3 2 .|5 . 5 . 7 . 2' .",bridgeChords:'6 1 4 5 6 1 2 5',
    lead:'marimba',answer:'flute',comp:'kalimba',pad:'strings',bass:'upright',bassline:'1 . 1 5 . 5 1 .',strum:'1.3.x.3.1.3.x.4.',
    drums:{kick:'x...x...x...x...',conga:'..x..xo.x.x..xox',low:'x.....x.....x.x.',shaker:'xoxoxoxoxoxoxoxo',clap:'....x.......x...'}},
  concert2:{key:43,scale:'major',bpm:120,bar:8,
    tune:"5 . 5 3 . 5 6 5|. 3 . 1 3 - . .|6 . 6 4 . 6 1' 6|. 5 . 3 5 - . .|5 . 5 3 . 5 1' .|2' . 1' 6 . 5 6 .|4 . 5 6 . 5 4 2|1 . 3 . 1 . . .",chords:'1 1 4 1 1 4 2/5 1',
    bridge:"6 - . 4 6 . 1' .|5 - . 3 5 . 1' .|4 - . 2 4 . 6 .|5 . 6 . 7 - . .|6 - . 4 6 . 1' .|3' - . 1' 5 . 1' .|2' . 1' 6 . 7 . 2'|1' . 1' . 1' . . .",bridgeChords:'4 1 2 5 4 1 2/5 1',
    lead:'steelpan',answer:'marimba',comp:'guitar',pad:'organ',bass:'electric',bassline:'1 . . 3 5 . 5 .',strum:'..x...x...x...x.',
    drums:{kick:'x...x...x...x...',stick:'x..x..x...x..x..',shaker:'xoxoxoxoxoxoxoxo',conga:'......x...x...x.',clap:'....x.......x...'}},
  concert3:{key:45,scale:'minor',bpm:138,bar:6,
    tune:"1 - 3 - 5 -|4 - 3 - 2 -|3 - 5 - 1' -|7 - 5 - - .|6 - 1' - 6 -|5 - 3 - 1 -|4 - 3 - 2 -|1 - 5 - 1' .",chords:'1 4 1 3 6 1 5M 1',
    bridge:"1' - 7 - 6 -|5 - 3 - 5 -|6 - 5 - 4 -|3 - 1 - 3 -|4 - 6 - 1' -|2' - 1' - 7 -|6 - 4 - 2 -|5 - #7 - 2' .",bridgeChords:'6 3 4 1 4 7 4 5M',
    lead:'harpsi',answer:'choir',comp:'musicbox',pad:'strings',bass:'tuba',bassline:'1 - . . . .',strum:'....x...x...',
    drums:{kick:'x...........',stick:'....x...x...',brush:'....x...x...',timpani:'x...........',triangle:'x...........'}},
  concert4:{key:40,scale:'dorian',bpm:132,bar:8,
    tune:"1 . 1 3 . 4 5 .|7 . 5 . 4 5 . .|1 . 1 3 . 4 5 .|1' . 7 5 4 . . .|6 . 6 5 . 4 5 .|7 . 1' . 5 - . .|4 . 5 4 . 3 1 .|3 4 5 . 1 . . .",chords:'1 3 1 4 4 3 4 1',
    bridge:"3' - . 2' 1' . 7 .|5 - . 7 2' . 7 .|3' - . 2' 1' . 6 .|4 . 5 . 6 . 7 .|3' - . 2' 1' . 7 .|5 . 7 . 3' . 5' .|4' . 3' . 2' . 1' .|2' . 7 . 5 . . .",bridgeChords:'1 5 4 7 1 3 4 5',
    lead:'lead',answer:'brass',comp:'organ',pad:'synthpad',bass:'synth',bassline:'1 1 8 1 1 8 1 5',strum:'x..x..x.x..x..x.',
    drums:{kick:'x...x...x...x.x.',snare:'....x.......x...',hat:'x.x.x.x.x.x.x.x.',open:'..x...x...x...x.',tom:'..............xx'}},
  jungle:{key:45,scale:'dorian',bpm:126,bar:8,
    tune:"5 . 5 4 . 3 . 1|3 . 4 5 - - . .|6 . 6 5 . 4 . 3|4 . 3 1 - - . .|5 . 5 4 . 3 . 5|1' . 7 5 - - . .|6 5 4 3 4 . 2 .|1 - - . 1 . 1 .",chords:'1 1 4 4 1 3 4 1',
    bridge:"1' - . 7 . 5 . 7|1' - . 2' . 1' 7 .|6 - . 6 . 4 . 6|5 - - - - . . .|3' . 2' 1' . 7 . 5|6 . 5 4 . 2 . 4|5 . 5 5 7 . 6 5|4 3 2 7, 1 . . .",bridgeChords:'1 1 4 5 3 4 5 1',
    lead:'marimba',answer:'flute',comp:'kalimba',pad:'strings',bass:'upright',bassline:'1 . 1 5 . 5 1 .',strum:'1.3.2.3.1.3.2.4.',
    drums:{kick:'x.....x.x.......',conga:'..x..xo...x..xox',low:'......x.......x.',shaker:'xoxoxoxoxoxoxoxo',wood:'x..x..x...x.x...'}},
  plush:{key:53,scale:'major',bpm:96,bar:6,
    tune:"5 - 1' - 3' -|2' - 1' - 6 -|4 - 6 - 1' -|7 - 6 - 5 -|5 - 1' - 3' -|2' - 1' - 6 -|7 - 5 - 2' -|1' - - - - -",chords:'1 6 4 5 1 4 5 1',
    bridge:"6 - - 5 4 -|3 - - 4 5 -|4 - - 3 2 -|5 - - - . .|6 - 1' - 6 -|5 - 1' - 3' -|2' - 7 - 5 -|1' - - - - -",bridgeChords:'4 1 2 5 4 1 5 1',
    lead:'musicbox',answer:'clarinet',comp:'harp',pad:'strings',bass:'upright',bassline:'1 - - - . .',strum:'....x...x...',
    drums:{triangle:'x...........',brush:'....o...o...'}},
  forest:{key:43,scale:'major',bpm:98,bar:8,swing:.08,
    tune:"3 - - 5 1' - 7 6|5 - - - 3 - . .|4 - - 6 2' - 1' 7|6 - - - - - . .|3' - - 2' 1' - 6 1'|7 - - 5 3 - . 5|6 - 5 4 2 - 7, 2|1 - - - - - . .",chords:'1 3 2 4 6 3 2/5 1',
    bridge:"1' - 6 - 3 - 6 1'|1' - 6 - 4 - . .|5 - 3 - 1 - 3 5|7 - 6 5 2 - . .|3' - 2' 1' 6 - 1' 2'|1' - 6 4 6 - 1' -|2' - 1' 6 7 - 5 7|1' - - - - - . .",bridgeChords:'6 4 1 5 6 4 2/5 1',
    lead:'flute',answer:'horn',comp:'harp',pad:'strings',bass:'upright',bassline:'1 - - 5 - - 8 -',strum:'1.2.3.4.3.2.3.2.',
    drums:{kick:'x...............',brush:'........x.......',shaker:'o...o.o.o...o.o.',triangle:'............o...'}},
  cave:{key:38,scale:'minor',bpm:92,bar:8,
    tune:"1 . 5 . 3 - - .|2 . 1 . 7, - - .|6, . 3 . 1 - - .|7, . 2 . 5 - - .|1 . 5 . 3' - 2' .|1' . 7 . 5 - - .|6 . 5 . 4 - 3 .|2 - - - 1 - - .",chords:'1 7 6 5 1 3 4 5/1',
    bridge:"6 - - 5 6 - 1' -|7 - - 5 3 - - .|4 - - 3 4 - 6 -|5 - - - - - . .|6 - - 5 6 - 3' -|2' - - 7 5 - - .|1' - 7 6 5 - 4 -|5 - - - - - . .",bridgeChords:'6 3 4 5 6 5 4 5',
    lead:'kalimba',answer:'glass',comp:'harp',pad:'choir',bass:'upright',bassline:'1 - - . 5 - . .',strum:'1.....3.....2...',high:3,
    drums:{kick:'x...............',wood:'......x....o..x.',shaker:'....o.......o...',low:'..........x.....'}},
  sky:{key:50,scale:'major',bpm:138,bar:8,
    tune:"5 - 1' 2' 3' - - 2'|1' - 5 6 5 - . .|4 - 6 1' 2' - - 1'|7 - 5 6 5 - . .|5 - 1' 2' 3' - - 5'|4' - 3' 2' 1' - 6 .|2' - 1' 7 6 - 7 2'|1' - - - - - . .",chords:'1 1 4 5 1 4 2/5 1',
    bridge:"3' - - 1' 5 - 1' -|2' - - 7 5 - . .|1' - - 6 4 - 6 -|5 - - - - - 5 6|7 - - 5 3 - 5 7|1' - - 6 3 - 6 1'|2' - 1' - 6 - 4 6|5 - 6 - 7 - 2' -",bridgeChords:'1 5 4 1 3 6 2 5',
    lead:'whistle',answer:'glock',comp:'harp',pad:'strings',bass:'electric',bassline:'1 - 5 - 8 - 5 -',strum:'1.2.3.4.1.2.3.4.',high:1,
    drums:{kick:'x.......x..x....',snare:'....o.......o...',hat:'x.o.x.o.x.o.x.o.',tamb:'....x.......x...'}},
  beach:{key:43,scale:'major',bpm:112,bar:8,
    tune:"3 . 5 . 5 6 . 5|. 3 . 1 - - . .|2 . 4 . 4 5 . 4|. 2 . 7, - - . .|3 . 5 . 5 6 . 5|. 1' . 5 - - . .|6 . 5 4 . 3 2 .|1 . . 1 . 1 . .",chords:'1 1 5 5 1 1 4/5 1',
    bridge:"1' . 1' . 6 . 4 .|6 - - 5 4 - . .|5 . 5 . 3 . 1 .|3 - - 2 1 - . .|2 . 3 . 4 . 5 .|6 . 5 . 4 . 2 .|5 . 6 . 7 . 2' .|1' - - . 5 . . .",bridgeChords:'4 4 1 1 2 2 5 1',
    lead:'steelpan',answer:'marimba',comp:'guitar',pad:'organ',bass:'electric',bassline:'1 . . 3 . . 5 .',strum:'....x.x.....x.x.',
    drums:{kick:'x.......x.......',stick:'x..x..x...x..x..',shaker:'xoxoxoxoxoxoxoxo',conga:'......x...x...x.',hat:'....x.......x...'}},
  australia:{key:40,scale:'mixolydian',bpm:110,bar:8,swing:.1,
    tune:"1 - 3 5 6 5 3 .|1 - 3 5 6 - - .|7 - 6 5 4 - 2 .|1 - - - - - . .|1 - 3 5 6 5 3 5|1' - 7 6 5 - - .|4 - 4 3 2 - 7, .|1 - - - - - . .",chords:'1 1/4 7 1 1 1 7 1',
    bridge:"4 - 6 1' - - 6 4|5 - 3 1 - - . .|4 - 6 1' 2' - 1' 6|5 - - - - - . .|4 - 6 1' - - 6 4|5 - 3 1 3 - 5 -|7 - 6 5 4 - 2 7,|1 - - - - - . .",bridgeChords:'4 1 4 1 4 1 7 1',
    lead:'harmonica',answer:'whistle',comp:'guitar',pad:'organ',bass:'drone',bassline:'1 - - - 1 - 1 -',strum:'x...o.x.o...x.o.',
    drums:{kick:'x.......x.....x.',stick:'x...x...x.x.x...',low:'......x.......x.',shaker:'x.o.x.o.x.o.x.o.',clap:'....x.......x...'}},
  volcano:{key:40,scale:'minor',bpm:146,bar:8,
    tune:"1 1 . 1 3 - 2 1|5 - - 4 3 - . .|1 1 . 1 3 - 4 5|6 - - 5 4 - . .|1' 1' . 7 6 - 5 6|5 - - 3 1 - . .|4 4 . 3 2 - #7, 2|1 - - - - . . .",chords:'1 1 1 4 6 1 5M 1',
    bridge:"3' - - 2' 1' - 7 -|2' - - 1' 7 - 5 -|1' - - 7 6 - 4 -|5 - - - #7 - - -|3' - - 2' 1' - 7 -|2' - - 1' 7 - 5 -|1' - 6 - 4 - 6 -|#7 - - - 5 - - .",bridgeChords:'6 7 4 5M 6 7 4 5M',
    lead:'brass',answer:'lead',comp:'lead',pad:'strings',bass:'synth',bassline:'1 1 1 1 1 1 5 8',strum:'x..x..x.x..x..x.',
    drums:{kick:'x..x..x.x..x....',snare:'....x.......x..o',hat:'x.x.x.x.x.x.x.x.',tom:'..............xx'}},
  ice:{key:45,scale:'major',bpm:104,bar:6,
    tune:"3' - 2' - 1' -|5 - - - 6 7|1' - 7 - 6 -|3 - - - . .|4 - 5 - 6 -|5 - 1' - 3' -|2' - - 1' 7 -|1' - - - - -",chords:'1 1 6 3 4 1 5 1',
    bridge:"6 - - 1' 3' -|2' - 7 - 5 -|4 - - 6 1' -|7 - - - 5 -|6 - - 1' 3' -|5' - 3' - 1' -|2' - 6 - 7 -|1' - - - - -",bridgeChords:'6 5 4 5 6 1 5 1',
    lead:'glock',answer:'strings',comp:'harp',pad:'strings',bass:'upright',bassline:'1 - 5 - 8 -',strum:'1.2.3.4.3.2.',
    drums:{triangle:'x.......o...',tamb:'....o...o...',brush:'....o...o...'}},
  castle:{key:38,scale:'minor',bpm:106,bar:8,
    tune:"1 - 5, - 1 2 3 1|4 - 3 - 2 - . .|3 - 7, - 3 4 5 3|6 - 5 - 4 - . .|5 - 1' - 7 6 5 4|3 - 5 - 1 - . .|4 3 2 1 2 - #7, -|1 - - - - - . .",chords:'1 5M 3 4 1 1 4/5M 1',
    bridge:"5 - 5 6 7 - 5 -|3' - 2' 1' 7 - . .|4 - 4 5 6 - 4 -|2' - 1' 7 4 - . .|6 - 5 4 3 - 1 -|4 - 3 2 1 - 6, -|2 - 3 4 5 - #7 -|1' - 5 - 1 - . .",bridgeChords:'3 3 4 7 6 4 5M 1',
    lead:'horn',answer:'harpsi',comp:'harpsi',pad:'strings',bass:'tuba',bassline:'1 . 5 . 1 . 5 .',strum:'1.3.2.3.1.3.2.3.',
    drums:{kick:'x.......x.......',snare:'x..ox.oox..ox.oo',timpani:'x.............x.',tamb:'....x.......x...'}},
  underwater:{key:46,scale:'major',bpm:96,bar:6,
    tune:"5 - - 3' - -|2' - - 1' - -|6 - - 1' - -|5 - - - - .|4 - - 1' - -|3 - - 1' - -|2 - 4 - 6 -|5 - - - - .",chords:'1 5/6 4 1 4 1 2 5',
    bridge:"3' - - 2' 1' -|7 - - 5 - -|1' - - 7 6 -|3 - - - - .|4 - 6 - 1' -|3' - - 1' - -|2' - - 7 - -|1' - - - - .",bridgeChords:'1 5 6 3 4 1 5 1',
    lead:'glass',answer:'flute',comp:'epiano',pad:'choir',bass:'electric',bassline:'1 - - 5 - -',strum:'1.2.3.4.3.2.',
    drums:{shaker:'x...o...o...',kick:'x...........',conga:'......o.....'}},
  space:{key:40,scale:'minor',bpm:116,bar:8,
    tune:"1 - - - 5 - - 4|3 - - 2 1 - - .|6, - - - 3 - - 2|1 - - 7, 5, - - .|1 - - - 5 - - 6|7 - - 5 3 - - .|4 - - 3 2 - - 1|2 - - - - - . .",chords:'1 1 6 1 1 3 4 5',
    bridge:"3' - - 2' - - 1' -|7 - - 5 - - . .|1' - - 7 - - 6 -|5 - - 3 - - . .|6 - - 1' - - 3' -|2' - - 7 - - 5 -|4 - 5 - 6 - 1' -|7 - - - 2' - - .",bridgeChords:'6 3 4 1 6 5 4 7',
    lead:'lead',answer:'theremin',comp:'epiano',pad:'synthpad',bass:'synth',bassline:'1 8 1 8 1 8 1 8',strum:'1.2.3.4.2.3.4.3.',
    drums:{kick:'x...x...x...x...',clap:'....x.......x...',hat:'..x...x...x...x.',shaker:'o.o.o.o.o.o.o.o.'}},
  school:{key:48,scale:'major',bpm:128,bar:8,swing:.1,
    tune:"5 3 1 3 5 - 5 .|6 4 2 4 6 - . .|5 3 1 3 5 1' 7 6|5 - 4 3 2 - . .|5 3 1 3 5 - 5 .|6 4 6 1' 6 - . .|5 1' 7 6 5 4 3 2|1 . 5 . 1' . . .",chords:'1 2 1 5 1 4 1/5 1',
    bridge:"4 . 4 5 6 . 4 .|3 . 3 4 5 . 3 .|2 . 2 3 4 . 2 .|5 5 6 7 1' . . .|1' . 6 . 4 . 6 .|5 . 3 . 1 . 3 .|2 3 4 5 6 5 7 6|5 . 5 . 5 . . .",bridgeChords:'4 1 2 5/1 4 1 2 5',
    lead:'xylo',answer:'clarinet',comp:'guitar',pad:'organ',bass:'tuba',bassline:'1 . 5 . 1 . 5 .',strum:'....x.......x...',
    drums:{kick:'x.......x.......',snare:'....x..o....x.o.',hat:'x.o.x.o.x.o.x.o.',wood:'x...............'}},
  gym:{key:41,scale:'major',bpm:126,bar:8,
    tune:"1 . 1 2 3 . 5 .|5 - - 3 1 - . .|2 . 2 3 4 . 6 .|6 - - 4 2 - . .|3 . 3 4 5 . 1' .|1' - - 7 6 - . 5|4 . 6 . 5 . 7 .|1' - - - . 5 1' .",chords:'1 1 2 2 1 6 4/5 1',
    bridge:"6 - - - 5 4 - .|5 - - - 4 3 - .|4 - - - 3 2 - 3|5 - - - - - . .|6 - - - 1' 6 - .|5 - - - 1' 3' - .|2' - 1' - 7 - 6 -|5 - 6 - 7 - . .",bridgeChords:'4 1 2 5 4 1 2 5',
    lead:'brass',answer:'strings',comp:'epiano',pad:'strings',bass:'electric',bassline:'1 8 1 8 5 8 5 8',strum:'..x...x...x..xx.',
    drums:{kick:'x...x...x...x...',clap:'....x.......x...',hat:'x.o.x.o.x.o.x.o.',open:'..x...x...x...x.',tamb:'..............xo'}},
  trampoline:{key:38,scale:'major',bpm:148,bar:8,
    tune:"1 . 5 . 1' . 5 .|3' . 1' . 5 - . .|4 . 6 . 1' . 6 .|4' . 2' . 7 - . .|1 . 5 . 1' . 5 .|3' . 5' . 3' - . 1'|2' . 1' . 7 . 6 7|1' . . 1' . . . .",chords:'1 1 4 5 1 1 5 1',
    bridge:"6 6 . 6 1' - 6 .|5 5 . 5 1' - 5 .|4 4 . 4 6 - 4 .|3 . 4 . 5 - . .|6 6 . 6 1' - 3' .|2' 2' . 1' 7 - 5 .|6 . 7 . 1' . 2' .|7 - - . 5 . . .",bridgeChords:'4 1 4 1 6 5 4 5',
    lead:'xylo',answer:'brass',comp:'organ',pad:'organ',bass:'electric',bassline:'1 . 5 . 8 . 5 .',strum:'..x...x...x...x.',
    drums:{kick:'x.......x.......',snare:'....x.......x...',hat:'x.x.x.x.x.x.x.x.',wood:'..........x.x...'}},
  bluefield:{key:50,scale:'major',bpm:122,bar:8,
    tune:"3 - 5 - 1' - 7 5|6 - - 5 3 - . .|4 - 6 - 2' - 1' 6|5 - - - - . . .|3 - 5 - 1' - 2' 3'|2' - - 1' 6 - . .|4 - 6 - 7 - 2' -|1' - - - - - . .",chords:'1 6 2 5 1 2/6 4/5 1',
    bridge:"1' - - 6 1' - 2' -|3' - - 1' 5 - . .|1' - - 6 1' - 2' -|7 - - 5 2 - . .|1' - - 6 1' - 4' -|3' - - 2' 1' - 5 -|6 - 1' - 2' - 7 -|1' - - - - - . .",bridgeChords:'4 1 6 5 4 1 2/5 1',
    lead:'epiano',answer:'whistle',comp:'guitar',pad:'synthpad',bass:'synth',bassline:'1 - . 1 . 1 5 .',strum:'1.3.2.3.4.3.2.3.',high:1,
    drums:{kick:'x...x...x...x...',clap:'....x.......x...',shaker:'xoxoxoxoxoxoxoxo',hat:'..x...x...x...x.'}},
  dragon:{key:38,scale:'minor',bpm:110,bar:8,
    tune:"1 - - 2 3 - - 1|5 - - - 4 3 2 .|1 - - 2 3 - 5 -|4 - - - - - . .|6 - - 5 6 - - 1'|5 - - 3 1 - - .|4 - 3 - 2 - #7, -|1 - - - - - . .",chords:'1 3 1 4 6 1 4/5M 1',
    bridge:"1' - - 7 1' - 3' -|2' - - 7 5 - - .|1' - - 6 4 - 6 -|5 - - - - - . .|1' - - 7 1' - 3' -|4' - 3' - 2' - 1' -|7 - 6 - 5 - 4 -|5 - - - #7 - - -",bridgeChords:'6 5 4 1 6 4 3 5M',
    lead:'horn',answer:'choir',comp:'strings',pad:'choir',bass:'tuba',bassline:'1 - 1 1 1 - 5 -',strum:'x.xxx.xxx.xxx.xx',
    drums:{timpani:'x.....x.x.....xx',tom:'....x..x....x.x.',kick:'x.......x.......',snare:'....o.......o.oo',tamb:'x.......x.......'}},
  city:{key:36,scale:'dorian',bpm:112,bar:8,swing:.12,
    tune:"5 . . 7 1' . 7 5|. 4 5 . 3 - . .|4 . . 6 1' . 6 4|. 5 4 . 3 1 . .|5 . . 7 1' . 7 5|. 1' 3' . 2' - . .|1' . 7 . 5 4 . 3|1 - - . . . . .",chords:'1 1 4 1 1 1/5 4/5 1',
    bridge:"3' - - 2' 1' - 7 -|5 - - . 5 7 1' .|6 - - 4 6 - 1' -|2' - - . . . . .|3' - - 2' 1' - 7 -|5 - - . 4 5 7 .|6 . 5 . 4 . 3 .|2 - - 4 5 - - .",bridgeChords:'1 3 4 5 1 3 4 5',
    lead:'clarinet',answer:'vibes',comp:'epiano',pad:'organ',bass:'electric',bassline:'1 . 1 8 . 5 . 7',strum:'x..o..x...x..o..',
    drums:{kick:'x..x......x..x..',snare:'....x..o....x...',hat:'x.xxx.xxx.xxx.xx',open:'..............x.',conga:'......x..x......'}},
  vacation:{key:41,scale:'major',bpm:120,bar:8,
    tune:"5 - - 3 . 5 - 6|5 - - - . . 3 4|5 - - 3 . 5 - 1'|7 - 6 - - - . .|6 - - 4 . 6 - 7|1' - - 5 . . 3 5|4 - - 3 2 - 7, 2|1 - - - - - . .",chords:'1 1 3 6 4 1 2/5 1',
    bridge:"1' - . 1' 7 . 6 .|5 - - 6 5 - . .|6 - . 6 5 . 4 .|3 - - - - - . .|1' - . 1' 7 . 6 .|5 - - 1' 3' - . .|2' - . 1' 7 . 6 .|7 - - 6 5 - . .",bridgeChords:'4 1 4 1 4 1 2 5',
    lead:'whistle',answer:'harmonica',comp:'guitar',pad:'strings',bass:'upright',bassline:'1 - . 5 5 - . 1',strum:'x..x..x...x..x..',
    drums:{kick:'x.....x.x.....x.',stick:'x..x..x....x..x.',shaker:'xoxoxoxoxoxoxoxo',triangle:'....x.......x...'}},
  alien:{key:38,scale:'lydian',bpm:112,bar:8,
    tune:"1 . 3 . 4 - 5 .|7 - 5 . 3 - . .|2 . 4 . 6 - 5 .|4 - 2 . 7, - . .|1 . 3 . 4 - 5 .|1' - 7 . 5 - . .|6 . 4 . 2 . 3 .|1 - - . . 1' . .",chords:'1 1 2 7 1 1 2 1',
    bridge:"5 - - - 7 - 5 -|4 - - - - - . .|5 - - - 1' - 7 -|6 - - - - - . .|3' - 2' - 1' - 7 -|2' - 1' - 6 - 4 -|5 . 4 . 3 . 2 .|1 - - - - - . .",bridgeChords:'3 2 1 6 6 2 1/2 1',
    lead:'theremin',answer:'bubble',comp:'bubble',pad:'synthpad',bass:'synth',bassline:'1 . 1 . 8 . 5 .',strum:'1..3..2..4..3.2.',high:3,
    drums:{kick:'x.......x.x.....',wood:'...x..x....x..x.',hat:'..x...x...x...x.',clap:'....x.......x...',triangle:'..............o.'}},
};

/** The three notes of the chord sounding at this beat, as MIDI numbers from the key note up. */
export function chordAt(song:Song,beat:number){
  const e=((Math.floor(beat*2)%(song.bar*24))+song.bar*24)%(song.bar*24), bar=Math.floor(e/song.bar);
  const c=(bar<16?song.chords:song.bridgeChords).split(' ')[bar%8].split('/'), it=c[c.length>1&&e%song.bar>=song.bar/2?1:0];
  return [0,2,4].map((d,i)=>{const n=+it[0]-1+d;return song.key+SCALES[song.scale][n%7]+12*Math.floor(n/7)+(i===1&&it.endsWith('M')?1:0);});
}
