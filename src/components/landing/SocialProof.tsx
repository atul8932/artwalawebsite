import type { SiteContent } from '@/features/content/schema';
import { ProofVideo } from './ProofVideo';

export function SocialProof({ content }: { content: SiteContent }) {
  return (
    <div className="proof">
      <div className="in">
        <ProofVideo url={content.social.noseReelLink} title="Nose drawing reel">
          🔥 <b>{content.stats.noseReelViews} views</b> on our Nose drawing reel
        </ProofVideo>
        <ProofVideo url={content.social.sketchClassLink} title="Free sketching class">
          ▶ <b>{content.stats.sketchClassViews} views</b> on our free sketching class
        </ProofVideo>
        <span>
          👥 <b>{content.stats.facebookFollowers}</b> on Facebook
        </span>
      </div>
    </div>
  );
}
