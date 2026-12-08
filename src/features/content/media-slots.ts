/**
 * Every place on the public site that shows a photo or video, in page order, with a plain-language
 * description of where it appears. Used by the admin media manager and by "where is this file used".
 */
export interface SingleSlot {
  key:
    | 'heroVideoUrl'
    | 'heroPosterUrl'
    | 'demoVideoUrl'
    | 'demoPosterUrl'
    | 'noseReelUrl'
    | 'noseReelPosterUrl'
    | 'sketchClassUrl'
    | 'sketchClassPosterUrl';
  kind: 'VIDEO' | 'IMAGE';
  label: string;
}

export interface SlotGroup {
  id: string;
  section: string;
  where: string;
  recommended: string;
  slots: SingleSlot[];
}

export const SINGLE_SLOT_GROUPS: SlotGroup[] = [
  {
    id: 'hero',
    section: '1 · Hero (top of the page)',
    where:
      'Purple top section, next to "Sirf 45 Classes mein Zero se Realistic Portrait". Right side on laptop/desktop, below the heading on phones. Plays when the visitor taps ▶.',
    recommended: 'Video: YouTube link or MP4, 16:9 landscape, ~90 seconds. Poster: 1280×720 JPG/WebP.',
    slots: [
      { key: 'heroVideoUrl', kind: 'VIDEO', label: 'Hero video (90 sec intro)' },
      { key: 'heroPosterUrl', kind: 'IMAGE', label: 'Hero video cover image (poster)' },
    ],
  },
  {
    id: 'demo',
    section: '3 · Free demo class',
    where:
      'Light-purple section "Pehle free demo lo…", right of the text on desktop, below it on phones. The toast "Pehle free demo dekh lo!" links here.',
    recommended: 'Video: YouTube link or MP4, 16:9, 8–10 min. Poster: 1280×720.',
    slots: [
      { key: 'demoVideoUrl', kind: 'VIDEO', label: 'Free demo class video' },
      { key: 'demoPosterUrl', kind: 'IMAGE', label: 'Demo video cover image (poster)' },
    ],
  },
  {
    id: 'proof',
    section: '7 · Proof of Our Credibility — video boxes',
    where:
      'Under the five "Verify us" cards (YouTube / Instagram / Facebook / Google). Two video boxes side by side on desktop.',
    recommended: '16:9. YouTube links work best (Nose reel, Sketching class). Posters 1280×720.',
    slots: [
      { key: 'noseReelUrl', kind: 'VIDEO', label: '"20M+ views" Nose drawing reel' },
      { key: 'noseReelPosterUrl', kind: 'IMAGE', label: 'Nose reel cover image' },
      { key: 'sketchClassUrl', kind: 'VIDEO', label: 'Free sketching class video' },
      { key: 'sketchClassPosterUrl', kind: 'IMAGE', label: 'Sketching class cover image' },
    ],
  },
];

export interface ListInfo {
  collection: 'beforeAfter' | 'testimonials' | 'masterpieces' | 'mentors';
  section: string;
  where: string;
  recommended: string;
  limit: number;
}

export const LIST_SECTIONS: ListInfo[] = [
  {
    collection: 'beforeAfter',
    section: '2 · Real students, real progress (Before → After)',
    where:
      'White section "Inhone bhi zero se shuru kiya tha". Each card shows the Class-1 drawing → final portrait, with name, age, city. 3 per row on desktop.',
    recommended:
      'Portrait or square photos, at least 600 px wide. Both images of a pair should have the same shape.',
    limit: 6,
  },
  {
    collection: 'testimonials',
    section: '4 · Students ki zubaani (video testimonials)',
    where: 'Swipeable row of tall video cards: 4 visible on desktop, 2 on tablet, 1 on phones (with dots).',
    recommended: 'Vertical 9:16 videos, 30–60 sec (YouTube Shorts link or MP4). Poster 720×1280.',
    limit: 12,
  },
  {
    collection: 'masterpieces',
    section: '5 · Hamare Students ke Masterpieces (scrolling gallery)',
    where:
      'Purple "Hall of fame" band: two rows of artwork cards scrolling sideways (one row on phones). Name and batch under each picture.',
    recommended: 'Portrait 4:5 photos (e.g. 800×1000) of the student holding the final artwork.',
    limit: 40,
  },
  {
    collection: 'mentors',
    section: '8 · Aapko kaun sikhayega (mentors)',
    where: 'Mentor cards (photo, degrees, name, short bio), side by side on desktop.',
    recommended: 'Landscape 4:3 photo (e.g. 1200×900) of the mentor working.',
    limit: 6,
  },
];
