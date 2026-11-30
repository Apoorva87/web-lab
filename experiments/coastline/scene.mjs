export const PLACES = Object.freeze([
  { id: 'writing', title: 'Writings', place: 'At Bixby Bridge', x: .765, y: .325 },
  { id: 'dashboards', title: 'Dashboards', place: 'Out on the Pacific', x: .27, y: .51 },
  { id: 'gallery', title: 'GitHub Pages', place: 'Along the hills', x: .87, y: .62 },
  { id: 'projects', title: 'Projects', place: 'Where things meet', x: .54, y: .49 },
]);
const clamp = (value, min, max) => Math.min(max, Math.max(min, value));
export function frameFor(viewWidth, viewHeight) {
  const cover = Math.max(viewWidth / 1672, viewHeight / 941) * 1.025;
  const width = 1672 * cover;
  const height = 941 * cover;
  const focalX = viewWidth < viewHeight ? .82 : .62;
  return { width, height, left: clamp(viewWidth * .5 - focalX * width, viewWidth - width, 0), top: (viewHeight - height) * .45 };
}
export function markersFor(width, height) {
  const frame = frameFor(width, height);
  if (width < 900 || height < 560) {
    // A narrow photo crop cannot show every geographic anchor at once.
    // A two-column map of labels keeps all four destinations accessible.
    const compact = height < 560;
    const slots = [[.72, .31], [.25, .41], [.72, .61], [.25, .65]];
    const shortSlots = [[.72, .30], [.28, .30], [.72, .60], [.28, .60]];
    return PLACES.map((place, index) => ({ ...place, left: width * (compact ? shortSlots : slots)[index][0], top: height * (compact ? shortSlots : slots)[index][1] }));
  }
  return PLACES.map(place => ({ ...place, left: clamp(frame.left + place.x * frame.width, 120, width - 120), top: clamp(frame.top + place.y * frame.height, 150, height - 210) }));
}
