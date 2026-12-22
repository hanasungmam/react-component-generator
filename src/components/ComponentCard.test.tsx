import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ComponentCard } from './ComponentCard';
import type { GeneratedComponent } from '../types';

const component: GeneratedComponent = {
  id: 'c1',
  prompt: '파란 버튼',
  code: 'const A = () => <button>hi</button>;',
  createdAt: new Date('2026-01-02T03:04:05.000Z'),
};

function renderCard(props: { streaming?: boolean; component?: GeneratedComponent } = {}) {
  const ui = (p: typeof props) => (
    <ComponentCard
      component={p.component ?? component}
      streaming={p.streaming}
      onRemove={vi.fn()}
      onRegenerate={vi.fn()}
      isLoading={false}
    />
  );
  const view = render(ui(props));
  return { ...view, rerenderWith: (p: typeof props) => view.rerender(ui(p)) };
}

describe('ComponentCard 스트리밍', () => {
  it('스트리밍 중이면 코드 탭이 선택되고 도착한 코드를 보여준다', () => {
    renderCard({ streaming: true });

    expect(screen.getByRole('tab', { name: '코드', selected: true })).toBeInTheDocument();
    expect(screen.getByText(/const A = \(\) =>/)).toBeInTheDocument();
  });

  it('스트리밍 중에는 미리보기 탭으로 바꿀 수 없다', () => {
    renderCard({ streaming: true });

    expect(screen.getByRole('tab', { name: '미리보기' })).toBeDisabled();
  });

  it('스트리밍이 끝나면 미리보기 탭으로 전환된다', () => {
    const { rerenderWith } = renderCard({ streaming: true });

    rerenderWith({ streaming: false });

    expect(screen.getByRole('tab', { name: '미리보기', selected: true })).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: '미리보기' })).toBeEnabled();
  });

  it('스트리밍 중 코드가 갱신되면 화면의 코드도 따라간다', () => {
    const { rerenderWith } = renderCard({ streaming: true });

    rerenderWith({ streaming: true, component: { ...component, code: 'const B = 2;' } });

    expect(screen.getByText('const B = 2;')).toBeInTheDocument();
  });

  it('스트리밍 중에는 삭제할 수 없다', () => {
    renderCard({ streaming: true });

    expect(screen.getByRole('button', { name: '삭제' })).toBeDisabled();
  });

  it('스트리밍 중에는 코드를 복사할 수 없다', () => {
    renderCard({ streaming: true });

    expect(screen.getByRole('button', { name: '복사' })).toBeDisabled();
  });

  it('스트리밍이 끝난 코드 탭에서는 복사할 수 있다', async () => {
    const user = userEvent.setup();
    renderCard();
    await user.click(screen.getByRole('tab', { name: '코드' }));

    expect(screen.getByRole('button', { name: '복사' })).toBeEnabled();
  });

  it('스트리밍이 아니면 삭제할 수 있다', () => {
    renderCard();

    expect(screen.getByRole('button', { name: '삭제' })).toBeEnabled();
  });

  it('스트리밍이 아니면 처음부터 미리보기 탭이다', () => {
    renderCard();

    expect(screen.getByRole('tab', { name: '미리보기', selected: true })).toBeInTheDocument();
  });

  it('스트리밍이 끝난 뒤에는 사용자가 코드 탭으로 다시 바꿀 수 있다', async () => {
    const user = userEvent.setup();
    const { rerenderWith } = renderCard({ streaming: true });
    rerenderWith({ streaming: false });

    await user.click(screen.getByRole('tab', { name: '코드' }));

    expect(screen.getByRole('tab', { name: '코드', selected: true })).toBeInTheDocument();
  });
});
