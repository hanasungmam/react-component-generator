import { memo, useState } from 'react';
import type { GeneratedComponent } from '../types';
import { useI18n } from '../i18n/context';
import { LivePreview } from './LivePreview';
import { CodeView } from './CodeView';

interface ComponentCardProps {
  component: GeneratedComponent;
  onRemove: (id: string) => void;
  onRegenerate: (prompt: string) => void;
  isLoading: boolean;
  /** 코드가 아직 도착하는 중이면 true. 코드 탭을 고정하고 끝나면 미리보기로 넘어간다. */
  streaming?: boolean;
}

type Tab = 'preview' | 'code';

// 생성 중에는 draft 카드만 props가 바뀐다. memo로 저장된 카드와 미리보기가 같이 다시 그려지지 않게 한다.
export const ComponentCard = memo(function ComponentCard({
  component,
  onRemove,
  onRegenerate,
  isLoading,
  streaming = false,
}: ComponentCardProps) {
  const { lang, t } = useI18n();
  const [activeTab, setActiveTab] = useState<Tab>(streaming ? 'code' : 'preview');
  // 스트리밍 상태가 바뀌는 순간에만 탭을 맞춘다. (렌더 중 상태 조정 패턴)
  const [wasStreaming, setWasStreaming] = useState(streaming);
  if (streaming !== wasStreaming) {
    setWasStreaming(streaming);
    setActiveTab(streaming ? 'code' : 'preview');
  }
  const [previewKey, setPreviewKey] = useState(0);
  const createdAt = component.createdAt.toLocaleTimeString(lang === 'ko' ? 'ko-KR' : 'en-US', {
    hour: '2-digit',
    minute: '2-digit',
  });

  return (
    <article className="win component-card">
      <div className="win-title">
        <span>{t('card.created', { time: createdAt })}</span>
      </div>
      <div className="card-header">
        <p className="card-prompt">{component.prompt}</p>
        <div className="card-actions">
          <button
            className="btn btn--square"
            onClick={() => setPreviewKey((k) => k + 1)}
            title={t('card.refresh')}
            aria-label={t('card.refresh')}
          >
            ↻
          </button>
          <button
            className="btn"
            onClick={() => onRegenerate(component.prompt)}
            disabled={isLoading}
          >
            {isLoading ? t('prompt.generating') : t('card.regenerate')}
          </button>
          <button
            className="btn btn--danger"
            onClick={() => onRemove(component.id)}
            disabled={streaming}
          >
            {t('card.remove')}
          </button>
        </div>
      </div>
      <div className="card-tabs" role="tablist">
        <button
          role="tab"
          aria-selected={activeTab === 'preview'}
          className={`tab ${activeTab === 'preview' ? 'tab--active' : ''}`}
          onClick={() => setActiveTab('preview')}
          disabled={streaming}
        >
          {t('card.tabPreview')}
        </button>
        <button
          role="tab"
          aria-selected={activeTab === 'code'}
          className={`tab ${activeTab === 'code' ? 'tab--active' : ''}`}
          onClick={() => setActiveTab('code')}
        >
          {t('card.tabCode')}
        </button>
      </div>
      <div className="card-content" role="tabpanel">
        {activeTab === 'preview' ? (
          <LivePreview key={previewKey} code={component.code} />
        ) : (
          <CodeView code={component.code} streaming={streaming} />
        )}
      </div>
    </article>
  );
});
