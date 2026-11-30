// Editable, first-person drafts based on Apoorva's stated outlook.
// These are personal site copy, not quotations attributed to other authors.
export const content = {
  heroQuote: 'Aim higher. Go deeper. Keep refining.',
  name: 'Apoorva Karnik',
  profileHeading: 'Curious, down to the details.',
  profile: [
    'I’m Apoorva. I’m an engineer drawn to the space where hardware and software meet — low-level systems, reverse engineering, and the details that make things work.',
    'I like getting to the bare bones of a problem: questioning assumptions, following the details, and building an understanding I can trust.',
    'Away from the screen, landscape photography gives me another reason to slow down, look closely, and find a different perspective.'
  ],
  // The same links as Bayline's About panel, plus the résumé (a copy of Bayline's PDF).
  links: [
    { label: 'Résumé (PDF)', url: 'assets/Apoorva-Karnik-CV.pdf' },
    { label: 'Writing', url: 'https://apoorvakarnik.top/blog' },
    { label: 'Dashboards', url: 'https://apoorvakarnik.top/dashboards' },
    { label: 'Projects', url: 'https://apoorvakarnik.top/projects' },
    { label: 'LinkedIn', url: 'https://www.linkedin.com/in/apoorva-karnik-a1830738/' },
    { label: 'GitHub', url: 'https://github.com/Apoorva87' },
    { label: '500px', url: 'https://500px.com/p/apoorvakarnik1?view=photos' }
  ],
  thoughts: [
    { id: 'city', title: 'First principles', label: 'Go deeper', yaw: .43, pitch: .08, quote: 'Keep asking why until the pieces fit. Understanding begins where the easy explanation ends.' },
    { id: 'golden', title: 'A higher standard', label: 'Aim higher', yaw: -.34, pitch: .06, quote: 'Aim for perfection. Let every detail be a reason to make the next version better.' },
    { id: 'coast', title: 'A wider view', label: 'Look beyond', yaw: -Math.PI / 2, pitch: .03, quote: 'Stay close enough to see the details, and step back far enough to see what they mean.' },
    { id: 'hills', title: 'The work continues', label: 'Keep refining', yaw: Math.PI, pitch: .08, quote: 'There is always more to understand, a better question to ask, and a higher place to aim.' }
  ]
};
export default content;
