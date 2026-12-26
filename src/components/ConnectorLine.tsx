import React from 'react';

interface ConnectorLineProps {
  startX: number;
  startY: number;
  endX: number;
  endY: number;
  visible: boolean;
}

/**
 * Thin white rounded-elbow SVG connector line with circular endpoint dots,
 * matching the visual language of interactive-globe-map.vercel.app.
 */
export const ConnectorLine: React.FC<ConnectorLineProps> = ({
  startX,
  startY,
  endX,
  endY,
  visible,
}) => {
  if (!visible) return null;

  const dx = endX - startX;
  const dy = endY - startY;

  // Build a crisp horizontal -> vertical -> horizontal rounded elbow path
  const midX = startX + Math.max(36, dx * 0.34);
  const absDy = Math.abs(dy);
  const cornerRadius = Math.min(12, absDy / 2, Math.abs(midX - startX) / 2, Math.abs(endX - midX) / 2);

  let pathD: string;
  if (absDy < 4 || dx < 32) {
    pathD = `M ${startX} ${startY} L ${endX} ${endY}`;
  } else {
    const dirY = dy > 0 ? 1 : -1;
    const r = Math.max(0, cornerRadius);
    pathD = [
      `M ${startX} ${startY}`,
      `L ${midX - r} ${startY}`,
      `Q ${midX} ${startY} ${midX} ${startY + dirY * r}`,
      `L ${midX} ${endY - dirY * r}`,
      `Q ${midX} ${endY} ${midX + r} ${endY}`,
      `L ${endX} ${endY}`,
    ].join(' ');
  }

  return (
    <svg className="connector-layer" aria-hidden="true">
      <path d={pathD} className="connector-path" />
      <circle cx={startX} cy={startY} r={3.5} className="connector-dot" />
      <circle cx={endX} cy={endY} r={3.5} className="connector-dot" />
    </svg>
  );
};
