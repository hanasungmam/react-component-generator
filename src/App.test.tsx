import { describe, it, expect, beforeEach, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import App from './App';

function mockFetch(envKeys = { anthropic: false, google: false }) {
  vi.stubGlobal(
    'fetch',
    vi.fn(async (url: string) => {
      if (url === '/api/config') return { ok: true, json: async () => ({ envKeys }) };
      return { ok: true, json: async () => ({ code: 'render(<div>결과</div>);' }) };
    }),
  );
}

function stored(key: string) {
  const raw = localStorage.getItem(key);
  return raw === null ? null : JSON.parse(raw);
}

describe('App 새로고침 유지', () => {
  beforeEach(() => {
    localStorage.clear();
    vi.restoreAllMocks();
    mockFetch();
  });

  it('저장된 Provider와 해당 Provider의 API 키로 시작한다', () => {
    localStorage.setItem('rcg:provider', JSON.stringify('anthropic'));
    localStorage.setItem('rcg:api-keys', JSON.stringify({ anthropic: 'sk-ant-saved', google: '' }));

    render(<App />);

    expect(screen.getByLabelText('AI 제공자')).toHaveValue('anthropic');
    expect(screen.getByLabelText('API 키')).toHaveValue('sk-ant-saved');
  });

  it('저장된 Provider 값이 올바르지 않으면 기본값(google)으로 시작한다', () => {
    localStorage.setItem('rcg:provider', JSON.stringify('unknown-ai'));
    render(<App />);
    expect(screen.getByLabelText('AI 제공자')).toHaveValue('google');
  });

  it('Provider를 바꾸면 선택이 저장된다', async () => {
    const user = userEvent.setup();
    render(<App />);

    await user.selectOptions(screen.getByLabelText('AI 제공자'), 'anthropic');

    await waitFor(() => expect(stored('rcg:provider')).toBe('anthropic'));
  });

  it('API 키를 입력하면 현재 Provider의 키로 저장된다', async () => {
    const user = userEvent.setup();
    render(<App />);

    await user.type(screen.getByLabelText('API 키'), 'AIza-test');

    await waitFor(() => expect(stored('rcg:api-keys')).toEqual({ anthropic: '', google: 'AIza-test' }));
  });

  it('Provider를 바꿔도 각 Provider의 키가 따로 유지된다', async () => {
    const user = userEvent.setup();
    render(<App />);

    await user.type(screen.getByLabelText('API 키'), 'google-key');
    await user.selectOptions(screen.getByLabelText('AI 제공자'), 'anthropic');
    expect(screen.getByLabelText('API 키')).toHaveValue('');

    await user.selectOptions(screen.getByLabelText('AI 제공자'), 'google');
    expect(screen.getByLabelText('API 키')).toHaveValue('google-key');
  });

  it('컴포넌트를 생성하면 프롬프트가 기록에 저장되고 화면에 보인다', async () => {
    mockFetch({ anthropic: false, google: true });
    const user = userEvent.setup();
    render(<App />);
    await screen.findByText('.env 키가 연결되어 있습니다.');

    await user.type(screen.getByLabelText('컴포넌트 요청'), '로그인 폼');
    await user.click(screen.getByRole('button', { name: '컴포넌트 생성' }));

    await waitFor(() => expect(stored('rcg:prompt-history')).toEqual(['로그인 폼']));
    expect(await screen.findByRole('button', { name: '로그인 폼' })).toBeInTheDocument();
  });
});
