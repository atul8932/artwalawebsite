import type { CSSProperties } from 'react';
import { JoinButton } from '@/components/shared/JoinButton';
import { VideoEmbed } from '@/components/shared/VideoEmbed';
import type { SiteContent } from '@/features/content/schema';

export function DemoVideo({ content }: { content: SiteContent }) {
  const fallback = (
    <div>
      <div className="play">▶</div>
      <b>Free demo class · 8–10 min</b>Video yahan lagega
    </div>
  );
  const style = { '--d': 1 } as CSSProperties;
  return (
    <section className="tint" id="demo">
      <div className="in two">
        <div className="sec-head rv" style={{ margin: 0 }}>
          <span className="kicker">Free demo class</span>
          <h2>Pehle free demo lo, dekho hum kaise sikhate hain 👀</h2>
          <p>Free demo dekho. Samajh aaye aur pasand aaye, tabhi join karo.</p>
          <div style={{ marginTop: 6 }}>
            <JoinButton className="btn btn-main" location="demo">
              Join Now →
            </JoinButton>
          </div>
        </div>
        {content.media.demoVideoUrl ? (
          <VideoEmbed
            className="ph video rv"
            style={style}
            url={content.media.demoVideoUrl}
            poster={content.media.demoPosterUrl}
            title="Free demo class"
            fallback={fallback}
            event="demo_video_play"
          />
        ) : (
          <div className="ph video rv" style={style}>
            {fallback}
          </div>
        )}
      </div>
    </section>
  );
}
