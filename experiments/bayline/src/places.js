// Waypoints in the right-hand list: places to fly to, each with a postcard camera shot.
// The list (and the "Next" button) follows the order below.
//
// To edit:
// - A principle is optional. Add `principle: { n, title, line }` to any place, or remove
//   one; `credit` adds a small attribution line. Places without a principle show `note`.
// - `focus` is what the craft flies toward. `shot` is where the camera sits when it
//   arrives (eye), what it looks at (at), and its vertical field of view in degrees.
// - `boat` optionally parks a boat in the shot: [boat name, x, z].
// - `mirror: true` on a shot renders a true reflection in the nearest lake (the Palace lagoon).
// Units are metres; north is -z and east is +x (see geo.js).

export const PLACES = [
  {
    id: 'twinpeaks', name: 'Twin Peaks', focus: [135, 360, 195],
    shot: { eye: [700, 330, 100], at: [-300, 360, -380], fov: 32 },
    principle: { n: 1, title: 'Aim high, dare to try.', line: 'Even a failed try leaves you with a better answer than “What if?”' }
  },
  {
    id: 'palace', name: 'Palace of Fine Arts', focus: [-1360, 30, -3295],
    shot: { eye: [-1227, 22, -3220], at: [-1352, 25, -3292], fov: 38, mirror: true },
    principle: { n: 2, title: 'Be humble & honest, starting with yourself.', line: 'Don’t fool yourself. Have the courage to be honest.' }
  },
  {
    id: 'ggpark', name: 'Golden Gate Park', focus: [-1000, 40, -1240],
    shot: { eye: [-870, 58, -1236], at: [-1012, 18, -1262], fov: 44 },
    principle: { n: 3, title: 'Be a student, always!', line: 'Stay curious, always ready to learn.' }
  },
  {
    id: 'goldengate', name: 'Golden Gate Bridge', focus: [-3020, 150, -3490],
    shot: { eye: [-4130, 112, -3360], at: [-2900, 120, -3470], fov: 40 },
    principle: { n: 4, title: 'Love transcends all boundaries.', line: 'A few kind & thoughtful words go a long way.' }
  },
  {
    id: 'coit', name: 'Coit Tower', focus: [700, 150, -3230],
    shot: { eye: [880, 112, -3160], at: [700, 126, -3232], fov: 36 },
    principle: { n: 5, title: 'Help others!', line: 'Those who are happiest are those who do the most for others.', credit: 'Booker T. Washington, Up from Slavery' }
  },
  {
    id: 'salesforce', name: 'Salesforce Tower', focus: [1180, 200, -2330],
    shot: { eye: [880, 260, -1960], at: [1190, 210, -2340], fov: 38 },
    principle: { n: 6, title: 'Family comes first.', line: 'Every skyscraper needs a strong foundation.' }
  },
  {
    id: 'lombard', name: 'Lombard Street', focus: [190, 90, -3128],
    shot: { eye: [122, 128, -3128], at: [250, 70, -3140], fov: 42 },
    note: 'Eight hairpin turns in a single block.'
  },
  {
    id: 'alcatraz', name: 'Alcatraz', focus: [-520, 45, -4720],
    shot: { eye: [-330, 48, -4570], at: [-520, 36, -4718], fov: 36 },
    note: 'A lighthouse since 1854, a federal prison from 1934 to 1963.'
  },
  {
    id: 'ferrybuilding', name: 'Ferry Building', focus: [1650, 50, -2955],
    shot: { eye: [1830, 22, -3040], at: [1650, 40, -2955], fov: 38 },
    note: 'Its clock tower has kept the waterfront’s time since 1898.'
  },
  {
    id: 'oracle', name: 'Oracle Park', focus: [1650, 20, -1830],
    shot: { eye: [1534, 58, -1832], at: [1720, 14, -1840], fov: 44 },
    note: 'Home runs to right field can splash into McCovey Cove.'
  },
  {
    id: 'cityhall', name: 'City Hall', focus: [310, 60, -1450],
    shot: { eye: [328, 62, -1262], at: [310, 50, -1450], fov: 40 },
    note: 'Its dome rises higher than the U.S. Capitol’s.'
  }
];
