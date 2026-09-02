import { describe, it, expect, beforeAll } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { HashRouter } from 'react-router-dom';
import App from '@/App';

beforeAll(() => {
  // jsdom 缺失的浏览器 API 兜底，避免图表/媒体查询崩溃
  (globalThis as unknown as { ResizeObserver: unknown }).ResizeObserver = class {
    observe() {}
    unobserve() {}
    disconnect() {}
  };
  if (!window.matchMedia) {
    (window as unknown as { matchMedia: unknown }).matchMedia = () => ({
      matches: false,
      addEventListener() {},
      removeEventListener() {},
      addListener() {},
      removeListener() {},
    });
  }
});

describe('App 冒烟测试', () => {
  it('首页可渲染且不崩溃', async () => {
    render(
      <HashRouter>
        <App />
      </HashRouter>,
    );
    // Dashboard 核心文案应出现
    expect(screen.getByText('今日预计总消耗')).toBeTruthy();
    expect(
      screen.getByText((c) => c.includes('基础代谢 + 运动净消耗 + 食物热效应')),
    ).toBeTruthy();
  });

  it('可在页面间导航（添加运动页可渲染）', async () => {
    render(
      <HashRouter>
        <App />
      </HashRouter>,
    );
    // 点击底部「添加」导航
    const addLabel = screen.getByText('添加');
    const addLink = addLabel.closest('a') as HTMLAnchorElement;
    fireEvent.click(addLink);
    await waitFor(() => {
      expect(screen.getByText('有氧运动')).toBeTruthy();
      expect(screen.getByText('力量训练')).toBeTruthy();
    });
  });
});
