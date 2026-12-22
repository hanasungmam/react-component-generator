import { useState } from 'react';
import { useI18n } from '../i18n/context';
import { EXAMPLES } from '../i18n/messages';
import { validatePrompt, PROMPT_MAX_LENGTH } from '../utils/validatePrompt';

interface PromptInputProps {
  onGenerate: (prompt: string) => void;
  isLoading: boolean;
  /** 최근에 생성한 프롬프트(최신순). 비어 있으면 영역을 숨긴다. */
  history?: string[];
}

export function PromptInput({ onGenerate, isLoading, history = [] }: PromptInputProps) {
  const { lang, t } = useI18n();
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
      <h2 className="prompt-heading">{t('prompt.heading')}</h2>
      <form onSubmit={handleSubmit} className="prompt-form">
        <textarea
          value={prompt}
          onChange={(e) => setPrompt(e.target.value)}
          placeholder={t('prompt.placeholder')}
          className="prompt-textarea"
          rows={4}
          aria-label={t('prompt.ariaLabel')}
          aria-invalid={!validation.valid}
          aria-describedby={validation.valid ? undefined : 'prompt-error'}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) {
              handleSubmit(e);
            }
          }}
        />
        <div className="prompt-meta">
          {validation.errorKey ? (
            <p id="prompt-error" role="alert" className="prompt-error">
              {t(validation.errorKey, { max: PROMPT_MAX_LENGTH })}
            </p>
          ) : (
            <span className="prompt-hint">{t('prompt.hint')}</span>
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
              <span className="loading-spinner">{t('prompt.generating')}</span>
            ) : (
              t('prompt.generate')
            )}
          </button>
        </div>
      </form>
      {history.length > 0 && (
        <div className="prompt-examples">
          <p className="examples-label">{t('prompt.recent')}</p>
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
        <p className="examples-label">{t('prompt.examples')}</p>
        <ul className="example-list">
          {EXAMPLES[lang].map((example) => (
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
