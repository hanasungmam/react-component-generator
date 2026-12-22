interface PixelMacProps {
  size?: number;
  className?: string;
}

/** 16x16 픽셀 격자로 그린 compact Mac. 화면의 커서는 CSS로 깜빡인다. */
export function PixelMac({ size = 16, className }: PixelMacProps) {
  return (
    <svg
      className={`pixel-mac ${className ?? ''}`}
      width={size}
      height={size}
      viewBox="0 0 16 16"
      shapeRendering="crispEdges"
      aria-hidden="true"
      focusable="false"
    >
      <rect className="pm-ink" x="2" y="1" width="12" height="14" />
      <rect className="pm-body" x="3" y="2" width="10" height="12" />
      <rect className="pm-ink" x="4" y="3" width="8" height="6" />
      <rect className="pm-screen" x="5" y="4" width="6" height="4" />
      <rect className="pm-cursor" x="6" y="5" width="2" height="2" />
      <rect className="pm-ink" x="5" y="11" width="6" height="1" />
    </svg>
  );
}
