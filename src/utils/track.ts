// 관리자 대시보드용 익명 이벤트 전송 (개인정보 없음, 실패해도 게임에 영향 없음)
export type TrackEvent =
  | 'page_view'
  | 'about_view'
  | 'ad_click'
  | 'email_copy'
  | 'invite_share'
  | 'install_click'
  | 'birthday_open';

export function track(e: TrackEvent, extra: Record<string, string> = {}) {
  try {
    if (typeof window === 'undefined') return;
    const base = window.location.pathname.startsWith('/snowtown') ? '/snowtown' : '';
    fetch(`${base}/api/track`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ e, ...extra }),
      keepalive: true,
    }).catch(() => {});
  } catch {
    // ignore
  }
}

// 페이지 방문은 브라우저 탭 하나당 1번만
export function trackPageViewOnce() {
  try {
    if (sessionStorage.getItem('st_pv')) return;
    sessionStorage.setItem('st_pv', '1');
  } catch {
    // sessionStorage 불가 환경도 그냥 전송
  }
  track('page_view', { ref: document.referrer || '' });
}
