import React from 'react';
import { X } from 'lucide-react';
import { useGame } from '../../store/useGameStore';
import { BLOCK_SHAPE_META, BLOCK_SHAPES, getBlocksFromSnowballRadius } from '../../utils/blockShapes';
import { BlockShapeSVG } from './ACIcons';

export const CarveShapeModal: React.FC = () => {
  const { carveModalBallId, setCarveModalBallId, snowballs, carveSnowball } = useGame();
  if (!carveModalBallId) return null;

  const ball = snowballs.find((b) => b.id === carveModalBallId);
  if (!ball) return null;

  const count = getBlocksFromSnowballRadius(ball.radius);

  return (
    <div className="ac-modal-backdrop" onClick={() => setCarveModalBallId(null)}>
      <div className="ac-sheet" onClick={(e) => e.stopPropagation()}>
        <div className="ac-sheet-ribbon" style={{ background: '#3ec495' }}>
          이글루 DIY 작업대
        </div>
        <div className="ac-sheet-header">
          <div>
            <h3>눈 블록 모양 선택</h3>
            <p>
              같은 규격의 눈 블록 <strong>{count}개</strong>를 조각해요 · 각도·기울기 자유 배치
            </p>
          </div>
          <button
            type="button"
            className="ac-close-btn"
            aria-label="닫기"
            onClick={() => setCarveModalBallId(null)}
          >
            <X size={18} />
          </button>
        </div>

        <div className="ac-shape-grid six-grid">
          {BLOCK_SHAPES.map((shape) => {
            const meta = BLOCK_SHAPE_META[shape];
            return (
              <button
                key={shape}
                type="button"
                className="ac-diy-card compact"
                onClick={() => carveSnowball(ball.id, shape)}
              >
                <div className="ac-diy-icon">
                  <BlockShapeSVG shape={shape} size={32} />
                </div>
                <div className="ac-diy-name">{meta.name}</div>
                <div className="ac-diy-tip">{meta.tip}</div>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
};
