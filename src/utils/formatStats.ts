export function formatKoreanPlayTime(totalSeconds: number): string {
  const sec = Math.max(0, Math.floor(totalSeconds));
  const hours = Math.floor(sec / 3600);
  const mins = Math.floor((sec % 3600) / 60);
  const remSec = sec % 60;
  if (hours > 0) {
    return `${hours.toLocaleString('ko-KR')}시간 ${String(mins).padStart(2, '0')}분 ${String(remSec).padStart(2, '0')}초`;
  }
  if (mins > 0) {
    return `${mins}분 ${String(remSec).padStart(2, '0')}초`;
  }
  return `${remSec}초`;
}

export function formatKoreanVisits(visits: number): string {
  return `${Math.max(0, Math.floor(visits)).toLocaleString('ko-KR')}명`;
}
