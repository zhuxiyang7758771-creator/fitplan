import type { ReactNode } from 'react';
import { NavLink, useLocation } from 'react-router-dom';
import { Home, Dumbbell, Plus, CalendarDays, BarChart3, User, Settings } from 'lucide-react';

const NAV = [
  { to: '/', label: '首页', icon: Home },
  { to: '/today', label: '今日', icon: Dumbbell },
  { to: '/add', label: '添加', icon: Plus, add: true },
  { to: '/history', label: '历史', icon: CalendarDays },
  { to: '/stats', label: '统计', icon: BarChart3 },
];

const TITLES: Record<string, string> = {
  '/': 'FitTrack',
  '/today': '今日训练',
  '/add': '添加运动',
  '/history': '历史记录',
  '/stats': '数据统计',
  '/profile': '个人资料',
  '/settings': '设置',
};

export default function Layout({ children }: { children: ReactNode }) {
  const { pathname } = useLocation();
  const title = TITLES[pathname] ?? 'FitTrack';

  return (
    <div className="app-shell">
      <header className="app-header">
        <h1>{title}</h1>
        <div style={{ display: 'flex', gap: 4 }}>
          <NavLink to="/profile" aria-label="个人资料" style={iconBtn}>
            <User size={20} />
          </NavLink>
          <NavLink to="/settings" aria-label="设置" style={iconBtn}>
            <Settings size={20} />
          </NavLink>
        </div>
      </header>

      <main className="app-main">{children}</main>

      <nav className="bottom-nav">
        {NAV.map((item) => {
          const Icon = item.icon;
          return (
            <NavLink
              key={item.to}
              to={item.to}
              className={({ isActive }) => (isActive ? 'active' : '')}
            >
              {item.add ? (
                <span className="nav-add">
                  <Icon size={22} />
                </span>
              ) : (
                <Icon size={20} />
              )}
              <span>{item.label}</span>
            </NavLink>
          );
        })}
      </nav>
    </div>
  );
}

const iconBtn: React.CSSProperties = {
  width: 38,
  height: 38,
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center',
  borderRadius: 10,
  color: '#5b6472',
};
