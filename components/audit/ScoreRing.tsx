type Props = {
  score: number | null; // 0–100, or null when Lighthouse couldn't measure it
  label: string;
  size?: number;
  strokeWidth?: number;
};

function scoreColor(score: number): string {
  if (score >= 90) return "#3fd47f"; // green
  if (score >= 50) return "#f2801f"; // orange
  return "#e5484d";                  // red
}

function scoreBg(score: number): string {
  if (score >= 90) return "#14301f"; // green track
  if (score >= 50) return "#3a2410"; // orange track
  return "#3a171a";                  // red track
}

export default function ScoreRing({
  score,
  label,
  size = 80,
  strokeWidth = 7,
}: Props) {
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const measured = score !== null;
  const offset = circumference - ((score ?? 0) / 100) * circumference;
  const color = measured ? scoreColor(score) : "#6b7079"; // gray-400
  const bg = measured ? scoreBg(score) : "#1e2023";       // gray track
  const center = size / 2;

  return (
    <div className="flex flex-col items-center gap-1.5">
      <div className="relative" style={{ width: size, height: size }}>
        <svg
          width={size}
          height={size}
          viewBox={`0 0 ${size} ${size}`}
          className="-rotate-90 transform"
        >
          {/* Track */}
          <circle
            cx={center}
            cy={center}
            r={radius}
            fill="none"
            stroke={bg}
            strokeWidth={strokeWidth}
          />
          {/* Progress */}
          <circle
            cx={center}
            cy={center}
            r={radius}
            fill="none"
            stroke={color}
            strokeWidth={strokeWidth}
            strokeLinecap="round"
            strokeDasharray={circumference}
            strokeDashoffset={offset}
            style={{ transition: "stroke-dashoffset 0.6s ease" }}
          />
        </svg>
        {/* Score text — centered over the SVG */}
        <div
          className="absolute inset-0 flex items-center justify-center"
          style={{ color }}
        >
          <span className="font-display text-xl font-semibold leading-none tabular-nums">{measured ? score : "—"}</span>
        </div>
      </div>
      <span className="text-xs font-medium text-gray-600">{label}</span>
      {!measured && <span className="text-[10px] text-gray-400">Not measured</span>}
    </div>
  );
}
