import React, { useEffect, useState } from 'react';

// 처음 들어올 때 필수 아닌 것(먼 산·눈 내림·전광판 등)은 조금 뒤에 하나씩 띄워서 초반 버벅임 줄이기
const startedAt = typeof performance !== 'undefined' ? performance.now() : 0;

type IdleWin = Window & { requestIdleCallback?: (cb: () => void, o?: { timeout: number }) => number };

export const Later: React.FC<{ ms: number; children: React.ReactNode }> = ({ ms, children }) => {
  const [show, setShow] = useState(() => performance.now() - startedAt >= ms);
  useEffect(() => {
    if (show) return;
    let cancelled = false;
    const wait = Math.max(0, ms - (performance.now() - startedAt));
    const t = window.setTimeout(() => {
      const w = window as IdleWin;
      // 브라우저가 한가할 때 띄우기 (최대 500ms까지만 기다림)
      if (w.requestIdleCallback) w.requestIdleCallback(() => !cancelled && setShow(true), { timeout: 500 });
      else setShow(true);
    }, wait);
    return () => {
      cancelled = true;
      window.clearTimeout(t);
    };
  }, [ms, show]);
  return show ? <>{children}</> : null;
};

// 단계별 시간 (페이지 열린 뒤 기준)
export const STAGE_SKY = 1200; // 먼 산·별·오로라
export const STAGE_SNOW = 1800; // 눈 내림
export const STAGE_ADS = 2600; // 전광판·광고탑·풍선·비행선 (가까운 것부터 하나씩)
export const STAGE_ADS_GAP = 250;
