import type { PhoneState, PhoneStep } from '../logic/game'

/** Snapshot of Lost Bone phone steps for local puzzle sandboxing (no API). */
export const DEV_STEPS: PhoneStep[] = [
  {
    n: 1, type: 'riddle', short: 'Food bowl', kind: 'Riddle → tag', title: 'Where dinner waits',
    clue: "I'm a table for one with a bowl on my back.\nThree times a day I serve up the four-legged boy's snack.\nThe dish just sits pretty, I do all the work.\nLook underneath me, where your next clue lurks.",
    clueB: null,
    hints: [
      'It’s in the kitchen, down near the floor.',
      'Not the metal dish itself — the stand that holds it.',
      'Look under the stand that holds Moose’s food bowl and tap the tag.',
    ],
    diffHints: [], playHints: [], hintsB: [],
    beat: 'Okay, yes — I always check my bowl when something goes missing. Next stop is… somewhere less dignified. Retracing is hungry work.',
    config: {},
    tag: null,
  },
  {
    n: 2, type: 'riddle', short: 'Trash can', kind: 'Riddle → tag', title: 'Where I scavenged',
    clue: 'When my bone goes missing, I know where to dig.\nIt\'s full of good smells, and the lid isn\'t big.\nMy humans say "NO!" when I\'m nosing inside.\nLook behind the spot where the leftovers hide.',
    clueB: null,
    hints: [
      'Still in the kitchen — not the bowl this time.',
      'Think about where leftovers and crumpled paper go.',
      'Look behind the kitchen trash can and tap the tag on the back.',
    ],
    diffHints: [], playHints: [], hintsB: [],
    beat: 'You found where I sniffed next. Dig carefully — I may have… recycled… a photo of where I played.',
    config: { placeholder: true },
    tag: null,
  },
  {
    n: 3, type: 'slide', short: 'Trash dig', kind: 'Sliding block puzzle', title: 'Dig through the trash',
    clue: 'Ohh yeah, I was digging around in the trash and must have dropped the next clue in there. You need to solve this puzzle to help me get the next clue out of the trash. Slide the junk around until the box drops into the trashcan at the bottom.',
    clueB: null,
    hints: [
      'The puzzle box only fits in the trashcan pocket at the bottom middle. Clear a path down the center.',
      'The outlined scrap is the one to move next.',
      'The outline and arrow show the exact next move.',
    ],
    diffHints: [], playHints: [], hintsB: [],
    beat: 'Gross. Effective. That torn photo is from where I was playing. Put it back together.',
    config: {
      slide: {
        w: 4, h: 8, exit: 1, goalY: 6, theme: 'trash',
        walls: [[0, 0], [3, 0], [0, 1], [3, 1], [0, 6], [3, 6], [0, 7], [3, 7]],
        pieces: [
          { t: 'box', x: 1, y: 0 },
          { t: 'Lp', x: 0, y: 3 },
          { t: 'Lo', x: 2, y: 3 },
          { t: 'moon', x: 1, y: 4 },
          { t: 'By', x: 0, y: 5 },
          { t: 'Bg', x: 3, y: 5 },
        ],
        walkthrough: [
          { i: 0, mx: 0, my: 1 }, { i: 4, mx: 1, my: 0 }, { i: 4, mx: 1, my: 0 }, { i: 4, mx: 0, my: 1 },
          { i: 3, mx: 0, my: 1 }, { i: 1, mx: 0, my: 1 }, { i: 4, mx: 0, my: 1 }, { i: 3, mx: 0, my: 1 },
          { i: 5, mx: -1, my: 0 }, { i: 2, mx: 0, my: 1 }, { i: 0, mx: 0, my: 1 }, { i: 0, mx: -1, my: 0 },
          { i: 2, mx: 0, my: -1 }, { i: 1, mx: 1, my: 0 }, { i: 2, mx: 0, my: -1 }, { i: 5, mx: 1, my: 0 },
          { i: 1, mx: 1, my: 0 }, { i: 0, mx: 0, my: 1 }, { i: 2, mx: -1, my: 0 }, { i: 2, mx: 0, my: -1 },
          { i: 0, mx: 0, my: -1 }, { i: 1, mx: 0, my: -1 }, { i: 2, mx: 0, my: -1 }, { i: 1, mx: 0, my: -1 },
          { i: 3, mx: 0, my: -1 }, { i: 3, mx: 0, my: -1 }, { i: 3, mx: 1, my: 0 }, { i: 0, mx: 0, my: 1 },
          { i: 0, mx: 0, my: 1 }, { i: 1, mx: -1, my: 0 }, { i: 3, mx: 0, my: -1 }, { i: 4, mx: 0, my: -1 },
          { i: 4, mx: 0, my: -1 }, { i: 4, mx: 0, my: -1 }, { i: 4, mx: 1, my: 0 }, { i: 0, mx: 1, my: 0 },
          { i: 0, mx: 0, my: 1 }, { i: 0, mx: 0, my: 1 },
        ],
      },
    },
    tag: null,
  },
  {
    n: 4, type: 'jigsaw', short: 'Photo', kind: 'Jigsaw → room hunt', title: 'Put the torn photo back together',
    clue: 'You found the photo for my next clue, but it got torn up in the trash. We need to put it back together!',
    clueB: null,
    hints: [
      'Corners first: look for the green wall and the ceiling fan.',
      'Match big shapes: the desk, the piano, the white cat tower.',
      'Still stuck? Look for Moose in the sweater — that piece is near the middle.',
    ],
    diffHints: [], playHints: [], hintsB: [],
    beat: 'Nice! You put the photo back together — looks like the piano is circled.',
    config: {
      jigsaw: {
        cols: 4, rows: 3,
        tray: [7, 2, 10, 0, 5, 11, 3, 8, 1, 9, 4, 6],
        photoUrl: '/hunt/stand-in/piano-circled.png',
      },
    },
    tag: null,
  },
  {
    n: 5, type: 'piano', short: 'Piano', kind: 'Piano lock + mic', title: 'Spell it on the piano',
    clue: "Hey I know this room, let's go find it! Looks like the next clue has something to do with a piano.",
    clueB: null,
    hints: [
      'Look for the room with the dark green wall, the desks, and the white piano.',
      'Check around the piano circled in the photo for a clue sticker.',
      'Go to the room with the piano and tap the clue sticker on the piano.',
    ],
    diffHints: [
      'Compare the photo to the real room — four things don’t match, and each one hides a playing card.',
      'Check the elephant picture, the red drawer, the black piano, and the blue cat tower. Match each card’s number to its suit above the box.',
      'Left to right: spades 9, diamonds 2, clubs 5, hearts 4.',
    ],
    playHints: [
      'It’s 5 letters, and only uses A to G.',
      'Police officers wear one. Starts with B.',
      'The word is BADGE. Play B, A, D, G, E.',
    ],
    hintsB: [],
    beat: 'Bravo. That word is my favorite thing to hear before fetch. It is not related to dogs. (It is.)',
    config: {
      piano: {
        lead: 'Looks like the key to this puzzle is found through music. Turn the piano on and figure out the 5-letter word from the riddle below. When you\'re ready to play the notes on the piano, tap "Start listening" below — hold your phone near the piano and play one note at a time!',
        clue: 'I\'m the officer on duty and I never leave my post.\nI guard the house from mailmen, squirrels, and the occasional ghost.\nEvery cop pins a shiny one on their chest to prove they\'re on the case.\nIts five letters are all musical notes. Play them, then find my hiding place.',
        kind: 'Piano + mic',
        word: 'BADGE',
        suits: ['spades', 'diamonds', 'clubs', 'hearts'],
        lockPhotoUrl: '/hunt/stand-in/music-room.png',
        lockClue: "Someone put a lock on this clue. Must have been Po playing games with us again. Looks like he left a photo that doesn't seem right. Maybe the photo will help us solve the combination to unlock the piano.",
        lockCode: '9254',
        placeholder: false,
      },
    },
    tag: null,
  },
  {
    n: 6, type: 'collar', short: 'Moose', kind: 'Moving tag', title: 'Ask Moose',
    clue: 'Badge... badge... is that supposed to mean something to me? Where did I put that clue?\nI\'ve checked the couch, my bed, and twice behind the trash can.\nI\'ve sniffed every corner of this house and come up empty.\nIt must be close, because I can almost smell it.\nCome help me look. Maybe seeing you will jog my memory.',
    clueB: null,
    hints: [
      'Moose was last seen near something soft.',
      'He wears a tag he can never take off.',
      'Find Moose and tap the tag on his collar.',
    ],
    diffHints: [], playHints: [], hintsB: [],
    beat: 'You found me. Fine. I buried my bone outside, and now I only speak in riddles.',
    config: { placeholder: true },
    tag: null,
  },
  {
    n: 7, type: 'treasure', short: 'Selfie', kind: 'Selfie → dig map → code', title: 'Facial recognition',
    clue: 'The treasure map is locked behind facial recognition. Take a selfie with me — Moose — then submit it to unlock the dig map.',
    clueB: null,
    hints: [
      'Find Moose and get both of you in the frame.',
      'Use the phone camera and get Moose in the frame.',
      'Any clear selfie with Moose works — approve the photo to unlock the map.',
    ],
    diffHints: [], playHints: [],
    hintsB: [
      'Start at the top-left corner of the patio and follow the dotted line.',
      'The path loops through the yard on the left, then comes back down beside the house.',
      'That’s it — you found the map I made. Now I remember: I hid it in the backyard somewhere. Use the map to find the spot. I think I hid it under a green drainage spout.',
    ],
    beat: '',
    config: {
      placeholder: true,
      treasure: { mapUrl: '/hunt/stand-in/yard-map.svg' },
      handoff: 'You found it! Go back inside and enter the code on the home hub to get a gift from me!',
      tagReveal: 'Face match confirmed. (Sort of.) Follow the map to the green spout.',
    },
    tag: null,
  },
]

export type DevShell = 'waiting' | 'intro' | 'handoff'

export interface DevScreen {
  id: string
  step: number
  phase: string | null
  label: string
  /** Non-puzzle shell screens (post-join narrative / lobby / hub). */
  shell?: DevShell
}

/** Flat list of every phone screen worth clicking through in the sandbox — post-join order. */
export const DEV_SCREENS: DevScreen[] = [
  { id: 'waiting', step: 0, phase: 'waiting', label: 'Lobby · Waiting', shell: 'waiting' },
  { id: 'intro', step: 0, phase: 'intro', label: 'Intro · Moose note', shell: 'intro' },
  { id: '1', step: 1, phase: null, label: '1 · Food bowl' },
  { id: '2', step: 2, phase: null, label: '2 · Trash can' },
  { id: '3', step: 3, phase: null, label: '3 · Trash dig' },
  { id: '4', step: 4, phase: null, label: '4 · Jigsaw' },
  { id: '5-find', step: 5, phase: 'find', label: '5 · Room hunt' },
  { id: '5-lock', step: 5, phase: 'lock', label: '5 · Suit lock' },
  { id: '5-play', step: 5, phase: 'play', label: '5 · Piano mic' },
  { id: '6', step: 6, phase: null, label: '6 · Collar' },
  { id: '7-a', step: 7, phase: 'a', label: '7 · Face scan' },
  { id: '7-b', step: 7, phase: 'b', label: '7 · Dig map' },
  { id: '7-handoff', step: 7, phase: 'dug', label: '7 · Hub handoff', shell: 'handoff' },
]

const INTRO_COPY =
  'Hi human! I seem to have misplaced my favorite bone, and I really need your help to find it. Lucky for you, I always leave myself clues so I can remember where I put it. Unfortunately, I\'m not the best detective — so I need you to help decipher them! I found the first clue all on my own, so when you\'re ready, we can read it together!'

/** Mock phone state for lobby / intro / handoff shells (no API). */
export function devPhoneState(screen: DevScreen): PhoneState {
  const started = new Date(Date.now() - 90_000).toISOString()
  const shell = screen.shell
  const status = shell === 'waiting' ? 'lobby' : 'running'
  const step = screen.step > 0 ? screen.step : 1
  const phase = shell === 'handoff' ? 'dug' : shell ? null : screen.phase
  return {
    serverNow: new Date().toISOString(),
    session: {
      id: 'dev-sandbox',
      status,
      step,
      phase,
      hintLevel: 0,
      hintsUsed: 0,
      startedAt: shell === 'waiting' ? null : started,
      stoppedAt: null,
      pausedAt: null,
      pausedTotalSeconds: 0,
      stepCount: DEV_STEPS.length,
    },
    hunt: {
      no: 1,
      slug: 'bone-heist',
      title: 'Moose’s Lost Bone',
      content: { intro: INTRO_COPY, coasters: true, coasterCaption: 'LOST BONE' },
    },
    steps: DEV_STEPS,
    players: [
      { id: 'p1', name: 'You', color: 'honey' },
      { id: 'p2', name: 'Alex', color: 'fjord' },
    ],
    me: { id: 'p1', name: 'You', color: 'honey' },
    result: null,
  }
}

export function screenFromParams(stepRaw: string | null, phaseRaw: string | null): DevScreen {
  if (!stepRaw && !phaseRaw) return DEV_SCREENS[0]
  const step = Number(stepRaw)
  const phase = phaseRaw && phaseRaw !== 'null' ? phaseRaw : null
  const hit = DEV_SCREENS.find((s) => s.step === step && s.phase === phase)
  if (hit) return hit
  if (Number.isFinite(step) && step > 0) {
    return DEV_SCREENS.find((s) => s.step === step && !s.shell) ?? DEV_SCREENS[0]
  }
  return DEV_SCREENS[0]
}
