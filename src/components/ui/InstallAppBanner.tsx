import React, { useEffect, useState } from 'react';
import { Copy, Check, Download, ExternalLink, Share, Smartphone, X } from 'lucide-react';
import { track } from '../../utils/track';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

type BrowserEnv =
  | { kind: 'standalone' }
  | { kind: 'inapp-kakao'; isIOS: boolean }
  | { kind: 'inapp-other'; appName: string; isIOS: boolean }
  | { kind: 'ios-safari' }
  | { kind: 'android-browser' }
  | { kind: 'desktop' };

function detectBrowserEnv(): BrowserEnv {
  if (typeof window === 'undefined') return { kind: 'desktop' };
  const ua = navigator.userAgent || '';
  const isStandalone =
    window.matchMedia('(display-mode: standalone)').matches ||
    (window.navigator as unknown as { standalone?: boolean }).standalone === true;
  if (isStandalone) return { kind: 'standalone' };

  const isIOS = /iPhone|iPad|iPod/i.test(ua);
  const isAndroid = /Android/i.test(ua);

  if (/KAKAOTALK/i.test(ua)) return { kind: 'inapp-kakao', isIOS };
  if (/Instagram/i.test(ua)) return { kind: 'inapp-other', appName: '인스타그램', isIOS };
  if (/NAVER/i.test(ua)) return { kind: 'inapp-other', appName: '네이버', isIOS };
  if (/Line\//i.test(ua)) return { kind: 'inapp-other', appName: '라인', isIOS };
  if (/FBAN|FBAV|FB_IAB/i.test(ua)) return { kind: 'inapp-other', appName: '페이스북', isIOS };
  if (/DaumApps|Everytime/i.test(ua)) return { kind: 'inapp-other', appName: '인앱', isIOS };

  if (isIOS) return { kind: 'ios-safari' };
  if (isAndroid) return { kind: 'android-browser' };
  return { kind: 'desktop' };
}

export const InstallAppBanner: React.FC = () => {
  const [env] = useState<BrowserEnv>(() => detectBrowserEnv());
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [dismissed, setDismissed] = useState<boolean>(() => {
    try {
      return sessionStorage.getItem('snowtown_install_dismissed') === '1';
    } catch {
      return false;
    }
  });
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    const onPrompt = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e as BeforeInstallPromptEvent);
    };
    window.addEventListener('beforeinstallprompt', onPrompt);
    return () => window.removeEventListener('beforeinstallprompt', onPrompt);
  }, []);

  if (dismissed || env.kind === 'standalone') return null;

  // On desktop only show if Chrome natively fired beforeinstallprompt
  if (env.kind === 'desktop' && !deferredPrompt) return null;

  const closeBanner = () => {
    setDismissed(true);
    try {
      sessionStorage.setItem('snowtown_install_dismissed', '1');
    } catch {
      // ignore
    }
  };

  const openExternalBrowser = () => {
    const href = window.location.href;
    if (env.kind === 'inapp-kakao') {
      // Official KakaoTalk external browser jump (opens Safari on iPhone, Chrome/Samsung Internet on Galaxy)
      window.location.href = `kakaotalk://web/openExternal?url=${encodeURIComponent(href)}`;
      return;
    }
    if (!('isIOS' in env && env.isIOS)) {
      // Android Intent jump straight into Chrome!
      const stripped = href.replace(/^https?:\/\//i, '');
      window.location.href = `intent://${stripped}#Intent;scheme=https;package=com.android.chrome;S.browser_fallback_url=${encodeURIComponent(href)};end`;
      return;
    }
    // iOS non-Kakao in-app browser fallback: copy link so user can paste into Safari
    copyCurrentUrl();
  };

  const copyCurrentUrl = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      // ignore
    }
  };

  const handleInstallClick = async () => {
    if (!deferredPrompt) return;
    track('install_click');
    try {
      await deferredPrompt.prompt();
      const res = await deferredPrompt.userChoice;
      if (res.outcome === 'accepted') {
        closeBanner();
      }
      setDeferredPrompt(null);
    } catch {
      closeBanner();
    }
  };

  const isInApp = env.kind === 'inapp-kakao' || env.kind === 'inapp-other';
  const isIOS =
    env.kind === 'ios-safari' ||
    ((env.kind === 'inapp-kakao' || env.kind === 'inapp-other') && env.isIOS);

  return (
    <div className="st-install-wrap" role="dialog" aria-label="앱 설치 안내">
      <div className="st-install-card">
        <button
          type="button"
          className="st-install-close"
          onClick={closeBanner}
          aria-label="닫기"
        >
          <X size={15} />
        </button>

        <div className="st-install-row">
          <div className="st-install-icon">
            {isInApp ? <ExternalLink size={20} /> : <Smartphone size={20} />}
          </div>
          <div className="st-install-copy">
            {isInApp ? (
              <>
                <div className="st-install-title">
                  {env.kind === 'inapp-kakao'
                    ? '카카오톡 브라우저에서는 앱 설치가 제한돼요'
                    : `${env.appName} 앱에서는 웹앱 설치가 어려워요`}
                </div>
                <div className="st-install-sub">
                  {isIOS
                    ? env.kind === 'inapp-kakao'
                      ? '아래 버튼으로 Safari로 이동하면 홈 화면 앱 설치와 60fps 풀스크린이 바로 가능해요!'
                      : '우측 ⋯ 메뉴에서 [Safari로 열기]를 누르거나 링크를 복사해 Safari에서 열어주세요!'
                    : 'Chrome 브라우저로 바로 전환하면 홈 화면에 앱처럼 설치할 수 있어요!'}
                </div>
              </>
            ) : deferredPrompt ? (
              <>
                <div className="st-install-title">스노우타운을 앱으로 바로 설치하세요!</div>
                <div className="st-install-sub">
                  홈 화면 아이콘으로 1초 실행 · 주소창 없는 시원한 전체화면 플레이
                </div>
              </>
            ) : env.kind === 'ios-safari' ? (
              <>
                <div className="st-install-title">아이폰 홈 화면에 앱처럼 설치하기</div>
                <div className="st-install-sub">
                  하단 <Share size={12} style={{ verticalAlign: '-2px' }} /> 공유 버튼 →{' '}
                  <strong>홈 화면에 추가</strong>를 누르면 앱으로 바로 실행돼요!
                </div>
              </>
            ) : (
              <>
                <div className="st-install-title">갤럭시 홈 화면에 앱으로 추가하기</div>
                <div className="st-install-sub">
                  브라우저 메뉴(⋮) → <strong>앱 설치 / 홈 화면에 추가</strong>를 눌러보세요!
                </div>
              </>
            )}
          </div>
        </div>

        <div className="st-install-actions">
          {isInApp ? (
            <>
              {(env.kind === 'inapp-kakao' || !isIOS) && (
                <button type="button" className="st-btn primary sm" onClick={openExternalBrowser}>
                  <ExternalLink size={15} />
                  <span>{isIOS ? 'Safari 열기' : 'Chrome 열기'}</span>
                </button>
              )}
              <button type="button" className="st-btn ghost sm" onClick={copyCurrentUrl}>
                {copied ? <Check size={14} /> : <Copy size={14} />}
                <span>{copied ? '복사됨' : '링크 복사'}</span>
              </button>
            </>
          ) : deferredPrompt ? (
            <>
              <button type="button" className="st-btn primary sm" onClick={handleInstallClick}>
                <Download size={15} />
                <span>앱 설치</span>
              </button>
              <button type="button" className="st-btn ghost sm" onClick={closeBanner}>
                나중에
              </button>
            </>
          ) : (
            <button type="button" className="st-btn ghost sm" onClick={closeBanner}>
              확인
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
