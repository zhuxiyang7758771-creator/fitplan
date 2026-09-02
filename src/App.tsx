import { useEffect } from 'react';
import { Routes, Route, Navigate } from 'react-router-dom';
import { useStore } from '@/store/useStore';
import Layout from '@/components/Layout';
import Dashboard from '@/pages/Dashboard';
import Today from '@/pages/Today';
import AddWorkout from '@/pages/AddWorkout';
import History from '@/pages/History';
import Stats from '@/pages/Stats';
import Profile from '@/pages/Profile';
import Settings from '@/pages/Settings';

export default function App() {
  const load = useStore((s) => s.load);
  const loaded = useStore((s) => s.loaded);

  useEffect(() => {
    if (!loaded) load();
  }, [loaded, load]);

  return (
    <Layout>
      <Routes>
        <Route path="/" element={<Dashboard />} />
        <Route path="/today" element={<Today />} />
        <Route path="/add" element={<AddWorkout />} />
        <Route path="/history" element={<History />} />
        <Route path="/stats" element={<Stats />} />
        <Route path="/profile" element={<Profile />} />
        <Route path="/settings" element={<Settings />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </Layout>
  );
}
