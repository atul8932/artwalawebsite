import type { StaticImageData } from 'next/image';
import portrait from '@/assets/seekhoge/portrait.webp';
import eyes from '@/assets/seekhoge/eyes.webp';
import hair from '@/assets/seekhoge/hair.webp';
import lips from '@/assets/seekhoge/lips.webp';
import sketching from '@/assets/seekhoge/sketching.webp';
import hyperReal from '@/assets/seekhoge/hyper-real.webp';

const PICS: [string, StaticImageData][] = [
  ['Realistic Portrait', portrait],
  ['Eyes', eyes],
  ['Hair', hair],
  ['Lips', lips],
  ['Sketching', sketching],
  ['Hyper-real', hyperReal],
];

const SKILLS = [
  'Pencil control',
  'Lines aur 3D shapes',
  'Shading techniques',
  'Light aur shadow',
  'Grid method',
  'Freehand outline',
  'Still life',
  'Human anatomy',
  'Rapid sketching',
  'Face proportions',
  'Nose, ears, smile',
  'Curly hair, beard',
  'Skin tones',
  'Complete portraits',
];

const CAREER = [
  'Art se earning',
  'Pehla order kaise laayein',
  'Social media growth',
  'Portfolio ready karna',
  'Jobs ke liye apply',
  'Best career advice',
];

/** Everything the course covers, on one screen. Sits just before the money-back guarantee. */
export function SeekhogeSection() {
  return (
    <section className="band sk" id="seekhoge">
      <div className="in sk-in">
        <h2>
          Ek hi course mein <br />
          <em>itna sab kuch seekhoge!</em>
        </h2>
        <ul className="sk-pics">
          {PICS.map(([label, img]) => (
            <li key={label}>
              {/* Already small, pre-compressed WebP files: no optimizer round trip needed. */}
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={img.src}
                width={img.width}
                height={img.height}
                alt={`${label} ki pencil drawing`}
                loading="lazy"
                decoding="async"
              />
              <span>{label}</span>
            </li>
          ))}
        </ul>
        <ul className="sk-list">
          {SKILLS.map((s) => (
            <li key={s}>{s}</li>
          ))}
        </ul>
        <div className="sk-plus">
          <h3>Saath mein earning aur career bhi!</h3>
          <ul>
            {CAREER.map((c) => (
              <li key={c}>{c}</li>
            ))}
          </ul>
        </div>
      </div>
    </section>
  );
}
