import { useState, useEffect, useCallback } from 'react';
import { PromptInput } from './components/PromptInput';
import { ComponentCard } from './components/ComponentCard';
import { PixelMac } from './components/PixelMac';
import { useComponentGenerator } from './hooks/useComponentGenerator';
import { usePersistentState } from './hooks/usePersistentState';
import { useI18n } from './i18n/context';
import { LANGS } from './i18n/messages';
import { addToHistory } from './utils/promptHistory';
import { STORAGE_KEYS } from './utils/storageKeys';
import type { Provider } from './types';
import './App.css';

const PROVIDER_CONFIG = {
  anthropic: { label: 'Anthropic', placeholder: 'sk-ant-...' },
  google: { label: 'Google', placeholder: 'AIza...' },
} as const;

// 언어 이름은 현재 화면 언어와 상관없이 항상 자기 언어로 보여준다.
const LANG_NAMES = { ko: '한국어', en: 'English' } as const;

const EMPTY_KEYS: Record<Provider, string> = { anthropic: '', google: '' };

function deserializeProvider(raw: unknown): Provider {
  if (raw === 'anthropic' || raw === 'google') return raw;
  throw new Error('invalid provider');
}

function deserializeApiKeys(raw: unknown): Record<Provider, string> {
  const keys = raw as Partial<Record<Provider, unknown>> | null;
  return {
    anthropic: typeof keys?.anthropic === 'string' ? keys.anthropic : '',
    google: typeof keys?.google === 'string' ? keys.google : '',
  };
}

function deserializeHistory(raw: unknown): string[] {
  if (!Array.isArray(raw) || !raw.every((item) => typeof item === 'string')) {
    throw new Error('invalid history');
  }
  return raw;
}

function App() {
  const { lang, setLang, t } = useI18n();
  const [apiKeys, setApiKeys] = usePersistentState<Record<Provider, string>>(
    STORAGE_KEYS.apiKeys,
    EMPTY_KEYS,
    { deserialize: deserializeApiKeys },
  );
  const [showKey, setShowKey] = useState(false);
  const [provider, setProvider] = usePersistentState<Provider>(STORAGE_KEYS.provider, 'google', {
    deserialize: deserializeProvider,
  });
  const [promptHistory, setPromptHistory] = usePersistentState<string[]>(
    STORAGE_KEYS.promptHistory,
    [],
    { deserialize: deserializeHistory },
  );
  const apiKey = apiKeys[provider];
  const setApiKey = (value: string) => setApiKeys((prev) => ({ ...prev, [provider]: value }));
  const [envKeys, setEnvKeys] = useState<Record<Provider, boolean>>({
    anthropic: false,
    google: false,
  });
  const { components, draft, isLoading, error, generate, removeComponent, clearAll } =
    useComponentGenerator();
  // 생성 중인 draft는 맨 위 카드로 보여주고, 완료되면 같은 id로 확정되어 그 자리에 남는다.
  const visibleComponents = draft ? [draft, ...components] : components;

  useEffect(() => {
    fetch('/api/config')
      .then((res) => res.json())
      .then((data) => setEnvKeys(data.envKeys))
      .catch(() => {});
  }, []);

  const hasEnvKey = envKeys[provider];

  // 카드(memo)가 불필요하게 다시 그려지지 않도록 참조를 유지한다.
  const handleGenerate = useCallback(
    (prompt: string) => {
      if (!apiKey.trim() && !hasEnvKey) {
        alert(t('alert.keyRequired', { provider: PROVIDER_CONFIG[provider].label }));
        return;
      }
      setPromptHistory((prev) => addToHistory(prev, prompt));
      generate(prompt, apiKey || undefined, provider);
    },
    [apiKey, hasEnvKey, provider, t, setPromptHistory, generate],
  );

  const handleProviderChange = (newProvider: Provider) => {
    setProvider(newProvider);
  };

  const activeProvider = PROVIDER_CONFIG[provider].label;

  return (
    <div className="app">
      <header className="menubar">
        <PixelMac size={20} />
        <h1 className="menubar-title">{t('app.title')}</h1>
        <div className="menubar-status" aria-label={t('status.label')}>
          <span>{t('status.provider', { provider: activeProvider })}</span>
          <span>{t('status.count', { count: components.length })}</span>
        </div>
        <div className="lang-toggle" role="group" aria-label={t('lang.label')}>
          {LANGS.map((code) => (
            <button
              key={code}
              type="button"
              className={`lang-btn ${lang === code ? 'lang-btn--active' : ''}`}
              aria-pressed={lang === code}
              lang={code}
              onClick={() => setLang(code)}
            >
              {LANG_NAMES[code]}
            </button>
          ))}
        </div>
      </header>

      <div className="desktop">
        <main className="workspace">
          <section className="win win--prompt" aria-label={t('section.generate')}>
            <div className="win-title">
              <span>{t('win.new')}</span>
            </div>
            <div className="win-body">
              <PromptInput
                onGenerate={handleGenerate}
                isLoading={isLoading}
                history={promptHistory}
              />
            </div>
          </section>

          <aside className="win win--settings" aria-label={t('section.settings')}>
            <div className="win-title">
              <span>{t('win.settings')}</span>
            </div>
            <div className="win-body">
              <div className="field">
                <label htmlFor="provider">{t('settings.provider')}</label>
                <select
                  id="provider"
                  value={provider}
                  onChange={(e) => handleProviderChange(e.target.value as Provider)}
                >
                  {Object.entries(PROVIDER_CONFIG).map(([key, { label }]) => (
                    <option key={key} value={key}>
                      {label}
                    </option>
                  ))}
                </select>
              </div>
              <div className="field">
                <label htmlFor="api-key">{t('settings.apiKey')}</label>
                <div className="api-key-field">
                  <input
                    id="api-key"
                    type={showKey ? 'text' : 'password'}
                    value={apiKey}
                    onChange={(e) => setApiKey(e.target.value)}
                    placeholder={
                      hasEnvKey
                        ? t('settings.keyPlaceholderEnv')
                        : PROVIDER_CONFIG[provider].placeholder
                    }
                  />
                  <button
                    className="btn"
                    onClick={() => setShowKey(!showKey)}
                    type="button"
                  >
                    {showKey ? t('settings.hide') : t('settings.show')}
                  </button>
                </div>
                <p className="key-note">{t('settings.keyNote')}</p>
                <p className={`key-status ${hasEnvKey ? 'key-status--ready' : ''}`}>
                  {hasEnvKey ? t('settings.keyReady') : t('settings.keyMissing')}
                </p>
              </div>
            </div>
          </aside>
        </main>

        {error && (
          <div className="alert" role="alert">
            <span className="alert-icon" aria-hidden="true">
              !
            </span>
            <p>{error}</p>
          </div>
        )}

        <section className="results-section" aria-label={t('section.results')}>
          {components.length > 0 && (
            <div className="results-header">
              <h2>{t('results.header', { count: components.length })}</h2>
              <button className="btn btn--danger" onClick={clearAll}>
                {t('results.clearAll')}
              </button>
            </div>
          )}

          {components.length === 0 && !isLoading && (
            <div className="win win--empty">
              <div className="win-title">
                <span>{t('win.mine')}</span>
              </div>
              <div className="win-body empty-body">
                <PixelMac size={112} className="empty-mac" />
                <div className="empty-copy">
                  <h2>{t('results.emptyTitle')}</h2>
                  <p>{t('results.emptyHint')}</p>
                </div>
              </div>
            </div>
          )}

          {isLoading && !draft && (
            <div className="win win--loading" role="status">
              <div className="win-title">
                <span>{t('win.generating')}</span>
              </div>
              <div className="win-body">
                <p>{t('results.loading')}</p>
                <div className="loading-bar" aria-hidden="true">
                  <div className="loading-bar-fill" />
                </div>
              </div>
            </div>
          )}

          <div className="results-grid">
            {visibleComponents.map((component) => (
              <ComponentCard
                key={component.id}
                component={component}
                streaming={component.id === draft?.id}
                onRemove={removeComponent}
                onRegenerate={handleGenerate}
                isLoading={isLoading}
              />
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}

export default App;
