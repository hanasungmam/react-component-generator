import { useState } from 'react';
import { validatePrompt, PROMPT_MAX_LENGTH } from '../utils/validatePrompt';

interface PromptInputProps {
  onGenerate: (prompt: string) => void;
  isLoading: boolean;
  /** 최근에 생성한 프롬프트(최신순). 비어 있으면 영역을 숨긴다. */
  history?: string[];
}

const EXAMPLES = [
  'SaaS 관리자용 KPI 카드 3개. 매출, 활성 사용자, 전환율을 비교 가능한 형태로 표시',
  '설정 페이지의 알림 토글 패널. 이메일, 슬랙, 주간 리포트 옵션 포함',
  '검색 필터 바. 상태, 담당자, 날짜 범위를 선택하고 결과 수를 보여주는 UI',
  '온보딩 체크리스트. 5단계 진행률과 완료/대기 상태를 보여주는 카드',
  '요금제 비교 카드 3개. 추천 플랜을 강조하고 CTA 버튼 포함',
  '테이블 행 상세보기 패널. 선택한 고객의 기본 정보와 최근 활동 표시',
];

export function PromptInput({ onGenerate, isLoading, history = [] }: PromptInputProps) {
  const [prompt, setPrompt] = useState('');

  const validation = validatePrompt(prompt);
  const canSubmit = prompt.trim() !== '' && validation.valid && !isLoading;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (canSubmit) {
      onGenerate(prompt.trim());
    }
  };

  const handleExampleClick = (example: string) => {
    setPrompt(example);
  };

  return (
    <div className="prompt-section">
      <h2 className="prompt-heading">무엇을 만들까요?</h2>
      <form onSubmit={handleSubmit} className="prompt-form">
        <textarea
          value={prompt}
          onChange={(e) => setPrompt(e.target.value)}
          placeholder="예: 고객 목록 테이블 위에 들어갈 검색 필터 바를 만들어줘. 상태, 담당자, 날짜 범위 필터가 필요해."
          className="prompt-textarea"
          rows={4}
          aria-label="컴포넌트 요청"
          aria-invalid={!validation.valid}
          aria-describedby={validation.valid ? undefined : 'prompt-error'}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) {
              handleSubmit(e);
            }
          }}
        />
        <div className="prompt-meta">
          {validation.error ? (
            <p id="prompt-error" role="alert" className="prompt-error">
              {validation.error}
            </p>
          ) : (
            <span className="prompt-hint">Ctrl + Enter로도 생성할 수 있어요.</span>
          )}
          <span className={`prompt-count ${validation.valid ? '' : 'prompt-count--over'}`}>
            {`${prompt.trim().length} / ${PROMPT_MAX_LENGTH}`}
          </span>
        </div>
        <div className="prompt-actions">
          <button
            type="submit"
            className="btn btn--primary btn-generate"
            disabled={!canSubmit}
          >
            {isLoading ? (
              <span className="loading-spinner">생성 중...</span>
            ) : (
              '컴포넌트 생성'
            )}
          </button>
        </div>
      </form>
      {history.length > 0 && (
        <div className="prompt-examples">
          <p className="examples-label">최근 프롬프트</p>
          <ul className="example-list">
            {history.map((item) => (
              <li key={item}>
                <button
                  className="example-row"
                  onClick={() => handleExampleClick(item)}
                  type="button"
                >
                  {item}
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}
      <div className="prompt-examples">
        <p className="examples-label">예시 프롬프트</p>
        <ul className="example-list">
          {EXAMPLES.map((example) => (
            <li key={example}>
              <button
                className="example-row"
                onClick={() => handleExampleClick(example)}
                type="button"
              >
                {example}
              </button>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
