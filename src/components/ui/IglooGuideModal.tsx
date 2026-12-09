import React from 'react';
import { Home, Castle, X } from 'lucide-react';
import { useGame } from '../../store/useGameStore';

interface IglooGuideModalProps {
  open: boolean;
  onClose: () => void;
}

export const IglooGuideModal: React.FC<IglooGuideModalProps> = ({ open, onClose }) => {
  const { placeIglooGuide } = useGame();
  if (!open) return null;

  return (
    <div className="ac-modal-backdrop" onClick={onClose}>
      <div className="ac-sheet" onClick={(e) => e.stopPropagation()}>
        <div className="ac-sheet-ribbon" style={{ background: '#4db8e8' }}>
          마을 건축 가이드
        </div>
        <div className="ac-sheet-header">
          <div>
            <h3>이글루 터 잡기</h3>
            <p>바닥에 원형 가이드와 따뜻한 랜턴 러그를 깔아둬요. 블록은 어디든 자유롭게 쌓을 수 있어요.</p>
          </div>
          <button type="button" className="ac-close-btn" aria-label="닫기" onClick={onClose}>
            <X size={18} />
          </button>
        </div>

        <div className="ac-shape-grid">
          <button
            type="button"
            className="ac-diy-card"
            onClick={() => {
              if (placeIglooGuide('cozy')) onClose();
            }}
          >
            <div className="ac-diy-icon mint">
              <Home size={28} />
            </div>
            <div className="ac-diy-name">아담한 가이드</div>
            <div className="ac-diy-tip">반지름 2.5m · 둘이서 포근하게 짓기</div>
          </button>

          <button
            type="button"
            className="ac-diy-card"
            onClick={() => {
              if (placeIglooGuide('party')) onClose();
            }}
          >
            <div className="ac-diy-icon sky">
              <Castle size={28} />
            </div>
            <div className="ac-diy-name">대형 파티 가이드</div>
            <div className="ac-diy-tip">반지름 3.5m · 여럿이 쌓는 아지트</div>
          </button>
        </div>
      </div>
    </div>
  );
};
