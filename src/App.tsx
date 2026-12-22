import { useState, useEffect } from 'react';
import { PromptInput } from './components/PromptInput';
import { ComponentCard } from './components/ComponentCard';
import { PixelMac } from './components/PixelMac';
import { useComponentGenerator } from './hooks/useComponentGenerator';
import { usePersistentState } from './hooks/usePersistentState';
import { addToHistory } from './utils/promptHistory';
import { STORAGE_KEYS } from './utils/storageKeys';
import type { Provider } from './types';
import './App.css';

const PROVIDER_CONFIG = {
  anthropic: { label: 'Anthropic', placeholder: 'sk-ant-...' },
  google: { label: 'Google', placeholder: 'AIza...' },
} as const;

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
  const { components, isLoading, error, generate, removeComponent, clearAll } =
    useComponentGenerator();

  useEffect(() => {
    fetch('/api/config')
      .then((res) => res.json())
      .then((data) => setEnvKeys(data.envKeys))
      .catch(() => {});
  }, []);

  const hasEnvKey = envKeys[provider];

  const handleGenerate = (prompt: string) => {
    if (!apiKey.trim() && !hasEnvKey) {
      alert(`${PROVIDER_CONFIG[provider].label} API 키를 입력하거나 .env에 설정해주세요.`);
      return;
    }
    setPromptHistory((prev) => addToHistory(prev, prompt));
    generate(prompt, apiKey || undefined, provider);
  };

  const handleProviderChange = (newProvider: Provider) => {
    setProvider(newProvider);
  };

  const activeProvider = PROVIDER_CONFIG[provider].label;

  return (
    <div className="app">
      <header className="menubar">
        <PixelMac size={20} />
        <h1 className="menubar-title">React 컴포넌트 생성기</h1>
        <div className="menubar-status" aria-label="현재 작업 상태">
          <span>{activeProvider} 사용 중</span>
          <span>컴포넌트 {components.length}개</span>
        </div>
      </header>

      <div className="desktop">
        <main className="workspace">
          <section className="win win--prompt" aria-label="컴포넌트 생성">
            <div className="win-title">
              <span>새 컴포넌트</span>
            </div>
            <div className="win-body">
              <PromptInput
                onGenerate={handleGenerate}
                isLoading={isLoading}
                history={promptHistory}
              />
            </div>
          </section>

          <aside className="win win--settings" aria-label="실행 설정">
            <div className="win-title">
              <span>설정</span>
            </div>
            <div className="win-body">
              <div className="field">
                <label htmlFor="provider">AI 제공자</label>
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
                <label htmlFor="api-key">API 키</label>
                <div className="api-key-field">
                  <input
                    id="api-key"
                    type={showKey ? 'text' : 'password'}
                    value={apiKey}
                    onChange={(e) => setApiKey(e.target.value)}
                    placeholder={
                      hasEnvKey
                        ? '서버 키 사용 중 (직접 입력으로 덮어쓰기 가능)'
                        : PROVIDER_CONFIG[provider].placeholder
                    }
                  />
                  <button
                    className="btn"
                    onClick={() => setShowKey(!showKey)}
                    type="button"
                  >
                    {showKey ? '숨기기' : '보기'}
                  </button>
                </div>
                <p className="key-note">
                  입력한 키는 이 브라우저에 저장됩니다. 공용 PC에서는 사용 후 지워주세요.
                </p>
                <p className={`key-status ${hasEnvKey ? 'key-status--ready' : ''}`}>
                  {hasEnvKey
                    ? '.env 키가 연결되어 있습니다.'
                    : '직접 입력하거나 서버 환경변수를 설정하세요.'}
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

        <section className="results-section" aria-label="생성 결과">
          {components.length > 0 && (
            <div className="results-header">
              <h2>생성된 컴포넌트 {components.length}개</h2>
              <button className="btn btn--danger" onClick={clearAll}>
                전체 삭제
              </button>
            </div>
          )}

          {components.length === 0 && !isLoading && (
            <div className="win win--empty">
              <div className="win-title">
                <span>내 컴포넌트</span>
              </div>
              <div className="win-body empty-body">
                <PixelMac size={112} className="empty-mac" />
                <div className="empty-copy">
                  <h2>아직 만든 컴포넌트가 없습니다.</h2>
                  <p>위 입력창에 요청을 쓰고 컴포넌트 생성을 눌러보세요.</p>
                </div>
              </div>
            </div>
          )}

          {isLoading && (
            <div className="win win--loading" role="status">
              <div className="win-title">
                <span>생성 중</span>
              </div>
              <div className="win-body">
                <p>컴포넌트를 생성하고 있습니다...</p>
                <div className="loading-bar" aria-hidden="true">
                  <div className="loading-bar-fill" />
                </div>
              </div>
            </div>
          )}

          <div className="results-grid">
            {components.map((component) => (
              <ComponentCard
                key={component.id}
                component={component}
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
