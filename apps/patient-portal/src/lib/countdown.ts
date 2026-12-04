const pad = (value: number): string => String(value).padStart(2, "0");

// "2d 04h 12m 09s" when more than a day away, "04:12:09" inside a day, "Starting now" once it has begun.
export const formatCountdown = (ms: number): string => {
  if (ms <= 0) return "Starting now";
  const totalSeconds = Math.floor(ms / 1000);
  const days = Math.floor(totalSeconds / 86_400);
  const hours = Math.floor((totalSeconds % 86_400) / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;
  return days > 0 ? `${days}d ${pad(hours)}h ${pad(minutes)}m ${pad(seconds)}s` : `${pad(hours)}:${pad(minutes)}:${pad(seconds)}`;
};
