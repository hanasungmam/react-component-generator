import { describe, it, expect, beforeEach, vi } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import App from '../App';
import { PromptInput } from '../components/PromptInput';
import { ComponentCard } from '../components/ComponentCard';
import { I18nProvider } from './I18nProvider';
import { EXAMPLES } from './messages';

function stubFetch() {
  vi.stubGlobal(
    'fetch',
    vi.fn(async () => ({ ok: true, json: async () => ({ envKeys: { anthropic: false, google: false } }) })),
  );
}

function setLang(lang: 'ko' | 'en') {
  localStorage.setItem('rcg:language', JSON.stringify(lang));
}

describe('언어 전환 화면', () => {
  beforeEach(() => {
    localStorage.clear();
    vi.restoreAllMocks();
    stubFetch();
  });

  it('언어 버튼이 현재 언어를 눌림 상태로 보여준다', () => {
    render(
      <I18nProvider>
        <App />
      </I18nProvider>,
    );
    const group = screen.getByRole('group', { name: '언어 선택' });
    expect(within(group).getByRole('button', { name: '한국어' })).toHaveAttribute('aria-pressed', 'true');
    expect(within(group).getByRole('button', { name: 'English' })).toHaveAttribute('aria-pressed', 'false');
  });

  it('English 버튼을 누르면 화면이 영어로 바뀐다', async () => {
    const user = userEvent.setup();
    render(
      <I18nProvider>
        <App />
      </I18nProvider>,
    );

    await user.click(screen.getByRole('button', { name: 'English' }));

    expect(screen.getByRole('heading', { name: 'What do you want to build?' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Generate component' })).toBeInTheDocument();
    expect(screen.getByLabelText('AI provider')).toBeInTheDocument();
    expect(screen.getByText('No components yet.')).toBeInTheDocument();
  });

  it('한국어 버튼을 누르면 다시 한국어로 돌아온다', async () => {
    setLang('en');
    const user = userEvent.setup();
    render(
      <I18nProvider>
        <App />
      </I18nProvider>,
    );

    await user.click(screen.getByRole('button', { name: '한국어' }));

    expect(screen.getByRole('heading', { name: '무엇을 만들까요?' })).toBeInTheDocument();
  });

  it('저장된 영어 선택이 새로고침 후에도 유지된다', () => {
    setLang('en');
    render(
      <I18nProvider>
        <App />
      </I18nProvider>,
    );
    expect(screen.getByRole('button', { name: 'Generate component' })).toBeInTheDocument();
  });

  it('영어에서는 API 키 안내 알림도 영어로 나온다', async () => {
    setLang('en');
    const alertSpy = vi.spyOn(window, 'alert').mockImplementation(() => {});
    const user = userEvent.setup();
    render(
      <I18nProvider>
        <App />
      </I18nProvider>,
    );

    await user.type(screen.getByLabelText('Component request'), 'login form');
    await user.click(screen.getByRole('button', { name: 'Generate component' }));

    expect(alertSpy).toHaveBeenCalledWith('Enter a Google API key or set it in .env.');
  });

  it('PromptInput은 영어에서 영어 오류 메시지와 영어 예시를 보여준다', async () => {
    setLang('en');
    const user = userEvent.setup();
    render(
      <I18nProvider>
        <PromptInput onGenerate={vi.fn()} isLoading={false} />
      </I18nProvider>,
    );

    expect(screen.getByRole('button', { name: EXAMPLES.en[0] })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: EXAMPLES.ko[0] })).not.toBeInTheDocument();

    await user.click(screen.getByRole('textbox'));
    await user.paste('a'.repeat(501));
    expect(screen.getByRole('alert')).toHaveTextContent('Keep your prompt to 500 characters or fewer.');
  });

  it('ComponentCard는 영어에서 탭과 버튼, 생성 시각 문구가 영어다', () => {
    setLang('en');
    render(
      <I18nProvider>
        <ComponentCard
          component={{ id: '1', prompt: 'p', code: 'render(<div />);', createdAt: new Date() }}
          onRemove={vi.fn()}
          onRegenerate={vi.fn()}
          isLoading={false}
        />
      </I18nProvider>,
    );

    expect(screen.getByRole('tab', { name: 'Preview' })).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: 'Code' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Regenerate' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Delete' })).toBeInTheDocument();
    expect(screen.getByText(/^Created /)).toBeInTheDocument();
  });
});
