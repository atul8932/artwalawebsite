import { JoinButton } from '@/components/shared/JoinButton';
import { Logo } from './Logo';

export function Navbar() {
  return (
    <nav aria-label="Main">
      <div className="in">
        <Logo label="Artwala Academy home" />
        <JoinButton className="btn btn-main" location="navbar">
          Join Now
        </JoinButton>
      </div>
    </nav>
  );
}
