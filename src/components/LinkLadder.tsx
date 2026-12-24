import { cn } from "../lib/utils";

interface LinkLadderProps {
  text: string;
  className?: string;
}

/**
 * Pure-CSS 60fps rolling typography cascade on `--power4-out`.
 * Screen readers read the single clean sr-only string without duplication.
 */
export function LinkLadder({ text, className }: LinkLadderProps) {
  return (
    <span className={cn("link-ladder", className)}>
      <span className="sr-only">{text}</span>
      <span aria-hidden="true" className="link-ladder__track">
        <span className="link-ladder__primary">{text}</span>
        <span className="link-ladder__clone">{text}</span>
      </span>
    </span>
  );
}
