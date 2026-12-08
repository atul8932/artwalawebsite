import type { SiteContent } from '@/features/content/schema';

export function SocialProof({ content }: { content: SiteContent }) {
  return (
    <div className="proof">
      <div className="in">
        <span>
          🔥 <b>{content.stats.noseReelViews} views</b> on our Nose drawing reel
        </span>
        <span>
          ▶ <b>{content.stats.sketchClassViews} views</b> on our free sketching class
        </span>
        <span>
          👥 <b>{content.stats.facebookFollowers}</b> on Facebook
        </span>
      </div>
    </div>
  );
}
