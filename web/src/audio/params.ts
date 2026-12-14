// Exact ParamIx constants dumped from SynfulOrchestra/src/SynfulParams.h
export const ParamIx = {
  GAIN: 0,
  TRANSIENT_GAIN: 1,
  HARMS_TILT: 2,
  HARMS_PARITY: 3,
  DETUNE: 9,
  HT_SPREAD: 18,
  MOD_SPREAD: 19,
  ABSORB: 24,
  TIME_SPREAD: 25,
  VEL_SPREAD: 26,
  TUNE_INSTRUMENT: 48,
  PAN_ADJUST: 49,
  PITCH_WHEEL_RANGE: 50,
  PLAYER_LOC_X: 51,
  PLAYER_LOC_Y: 52,
  X_SPREAD: 53,
  Y_SPREAD: 54,
  NUM_PLAYERS: 55,
  LOCALIZATION_MODE: 56,
  PLAYING_MODE_IX: 57,
  SYNFUL_PITCH_WHEEL_ENABLED: 58,
  EXPRESSION: 67,
  VIBRATO_DEPTH: 68,
  SUSTAIN_PEDAL: 69,
  TUNE_ORCHESTRA: 70,
  DELAY_FOR_EXPRESSION_ENABLED: 79,
  ROOM_SIZE_W: 138,
  ROOM_SIZE_L: 139,
  ROOM_SIZE_H: 140,
  LISTENER_LOC_X: 141,
  LISTENER_LOC_Y: 142,
  GOLDEN_RATIO: 143,
  CONSTRAIN_RATIO: 144,
  KEYSWITCH_START: 145,
  DELAY_FOR_EXPRESSION_ALL_CHANS: 146,
  KEYSWITCH_START_ALL_CHANS: 147,
  MIDI_CC_ALL_CHANS: 150,
  DIRECT: 151,
  WALLS2: 152,
  WALLS4: 153,
  MIDI_PAN_MODE: 155,
  GUI_MAPPED1: 161,
  GUI_MAPPED2: 162,
  GUI_MAPPED3: 163,
  GUI_MAPPED4: 164,
  GUI_MAPPED5: 165,
  GUI_MAPPED6: 166,
  GUI_MAPPED7: 167,
  GUI_MAPPED8: 168,
  GUI_MAPPED9: 169,
  GUI_MAPPED10: 170,
} as const;

export const GUI_MAPPED_SLOTS = [
  ParamIx.GUI_MAPPED1,
  ParamIx.GUI_MAPPED2,
  ParamIx.GUI_MAPPED3,
  ParamIx.GUI_MAPPED4,
  ParamIx.GUI_MAPPED5,
  ParamIx.GUI_MAPPED6,
  ParamIx.GUI_MAPPED7,
  ParamIx.GUI_MAPPED8,
  ParamIx.GUI_MAPPED9,
  ParamIx.GUI_MAPPED10,
] as const;

// Initial auto-loaded instrument bundle (user preference: cello + clarinet)
export const INITIAL_INSTRUMENTS = ['cello', 'clarinet'] as const;

// Program name -> primary .isr file(s) needed to play its default mode
export const PROGRAM_TO_BASE_ISR: Record<string, string[]> = {
  flute: ['flute'],
  oboe: ['oboe'],
  enghorn: ['enghorn'],
  clarinet: ['clarinet'],
  bassoon: ['bassoon'],
  horn: ['hornb', 'horn'],
  horns4: ['hornb', 'horn'],
  horns8: ['hornb', 'horn'],
  trumpet: ['trumpet'],
  trombone: ['trombone'],
  violin: ['violin'],
  viola: ['viola'],
  cello: ['cello'],
  bass: ['bass'],
  violins1: ['violin'],
  violins2: ['violin'],
  violas: ['viola'],
  cellos: ['cello'],
  basses: ['bass'],
  old_horn: ['horn'],
};

// Map string playing mode names to their specialized .isr suffixes
export function getIsrsForProgramAndMode(programName: string, modeName?: string): string[] {
  const key = programName.toLowerCase().trim();
  const base = PROGRAM_TO_BASE_ISR[key] ?? [];
  if (!modeName) return base;

  const m = modeName.toLowerCase();
  const stringFamily = key.startsWith('violin')
    ? 'violin'
    : key.startsWith('viola')
      ? 'viola'
      : key.startsWith('cello')
        ? 'cello'
        : key.startsWith('bass') && !key.startsWith('bassoon')
          ? 'bass'
          : null;

  if (!stringFamily) return base;

  const extra: string[] = [...base];
  if (m.includes('bartok')) extra.push(`${stringFamily}bartokpizz`);
  else if (m.includes('pizz')) extra.push(`${stringFamily}pizz`);
  else if (m.includes('col legno') || m.includes('collegno')) extra.push(`${stringFamily}collegno`);
  else if (m.includes('harm')) extra.push(`${stringFamily}harmnat`);
  else if (m.includes('sul pont') && m.includes('trem')) extra.push(`${stringFamily}sulponttrem`);
  else if (m.includes('sul pont') || m.includes('sulpont')) extra.push(`${stringFamily}sulpont`);
  else if (m.includes('trem')) extra.push(`${stringFamily}trem`);

  return [...new Set(extra)];
}

export interface DemoMidiInfo {
  id: string;
  label: string;
  url: string;
  defaultChannelPrograms: Record<number, string>;
  requiredIsrs: string[];
}

export const DEMO_MIDIS: DemoMidiInfo[] = [
  {
    id: 'beethoven',
    label: 'Beethoven Quartet',
    url: 'examples/midi/Beethoven Quartet.mid',
    defaultChannelPrograms: { 0: 'violin', 1: 'violin', 2: 'viola', 3: 'cello' },
    requiredIsrs: ['violin', 'viola', 'cello', 'flute'],
  },
  {
    id: 'tristan',
    label: 'Tristan',
    url: 'examples/midi/Tristan.mid',
    defaultChannelPrograms: {
      0: 'flute', // Flutes 1-2
      1: 'oboe', // Oboes 1-2
      2: 'clarinet', // Clarinets 1-2
      3: 'enghorn', // English Horn
      4: 'horn', // Horns 1-2
      5: 'horn', // Horns 3-4
      6: 'bassoon', // Bassoons 1-2
      7: 'bassoon', // Bassoon 3
      8: 'clarinet', // Bass Clarinet
      9: 'trombone', // Trombones 1-2
      10: 'trombone', // Trombone 3
      11: 'violins1', // 1st Violins
      12: 'violins2', // 2nd Violins
      13: 'violas', // Violas
      14: 'cellos', // Cellos
      15: 'basses', // Basses
    },
    requiredIsrs: ['flute', 'oboe', 'clarinet', 'enghorn', 'horn', 'hornb', 'bassoon', 'trombone', 'violin', 'viola', 'cello', 'bass'],
  },
  {
    id: 'horn-demo',
    label: 'Horn Demo',
    url: 'examples/midi/Horn Demo.mid',
    defaultChannelPrograms: { 0: 'horn' },
    requiredIsrs: ['horn', 'hornb', 'flute'],
  },
  {
    id: 'rite',
    label: 'Rite of Spring',
    url: 'examples/midi/Rite of Spring.mid',
    // Tracks 1-16 → channels 1-16 (first Synful instance in the original Cubase session).
    // Tracks 17-19 (Horn 1, Horns 2-8, Contrabass) reuse channels 1-3: the original
    // routed them to a second Synful instance, which this single 16-channel engine lacks.
    defaultChannelPrograms: {
      0: 'flute', // Piccolo
      1: 'flute', // Flute 1
      2: 'flute', // Flute 2
      3: 'flute', // Flute 3
      4: 'flute', // Alto Flute
      5: 'oboe', // Oboe 1
      6: 'oboe', // Oboe 2
      7: 'enghorn', // Cor anglais
      8: 'clarinet', // Piccolo Clarinet
      9: 'clarinet', // Clarinet 1
      10: 'clarinet', // Clarinets 2-3
      11: 'clarinet', // Bass Clarinets 1-2
      12: 'bassoon', // Bassoon 1
      13: 'bassoon', // Bassoon 2
      14: 'bassoon', // Bassoon 3
      15: 'bassoon', // Contrabassoons 1-2
    },
    requiredIsrs: ['flute', 'oboe', 'enghorn', 'clarinet', 'bassoon'],
  },
];
