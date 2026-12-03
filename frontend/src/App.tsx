import React, { Suspense, lazy, useEffect } from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { useAuthStore } from './store/authStore';
import { AppShell } from './components/AppShell';
import { LoginPage } from './pages/LoginPage';
import { RegisterPage } from './pages/RegisterPage';

const DashboardPage = lazy(() =>
  import('./pages/DashboardPage').then((m) => ({ default: m.DashboardPage }))
);
const PracticePage = lazy(() =>
  import('./pages/PracticePage').then((m) => ({ default: m.PracticePage }))
);
const MockTestsPage = lazy(() =>
  import('./pages/MockTestsPage').then((m) => ({ default: m.MockTestsPage }))
);
const ExamRunnerPage = lazy(() =>
  import('./pages/ExamRunnerPage').then((m) => ({ default: m.ExamRunnerPage }))
);
const ExamResultPage = lazy(() =>
  import('./pages/ExamResultPage').then((m) => ({ default: m.ExamResultPage }))
);
const MistakeAnalysisPage = lazy(() =>
  import('./pages/MistakeAnalysisPage').then((m) => ({
    default: m.MistakeAnalysisPage,
  }))
);
const VocabularyPage = lazy(() =>
  import('./pages/VocabularyPage').then((m) => ({ default: m.VocabularyPage }))
);
const HistoryPage = lazy(() =>
  import('./pages/HistoryPage').then((m) => ({ default: m.HistoryPage }))
);
const ProfilePage = lazy(() =>
  import('./pages/ProfilePage').then((m) => ({ default: m.ProfilePage }))
);

const PageFallback = () => (
  <div className="space-y-4">
    <div className="h-8 w-48 animate-pulse rounded-lg bg-slate-200" />
    <div className="h-48 animate-pulse rounded-2xl bg-slate-200" />
  </div>
);

const ProtectedRoute: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const token = useAuthStore((s) => s.token);
  if (!token) {
    return <Navigate to="/login" replace />;
  }
  return <>{children}</>;
};

export function App() {
  const { token, fetchMe } = useAuthStore();

  useEffect(() => {
    if (token) {
      fetchMe();
      // Prefetch tab chunks in idle time so tab switches never wait on JS downloads
      const timer = setTimeout(() => {
        import('./pages/PracticePage');
        import('./pages/MockTestsPage');
        import('./pages/MistakeAnalysisPage');
        import('./pages/VocabularyPage');
        import('./pages/HistoryPage');
        import('./pages/ProfilePage');
      }, 600);
      return () => clearTimeout(timer);
    }
  }, [token, fetchMe]);

  return (
    <BrowserRouter>
      <Suspense fallback={<PageFallback />}>
        <Routes>
          <Route path="/login" element={<LoginPage />} />
          <Route path="/register" element={<RegisterPage />} />

          <Route
            path="/"
            element={
              <ProtectedRoute>
                <AppShell />
              </ProtectedRoute>
            }
          >
            <Route index element={<DashboardPage />} />
            <Route path="practice" element={<PracticePage />} />
            <Route path="mock-tests" element={<MockTestsPage />} />
            <Route path="mock-tests/exam/:testId" element={<ExamRunnerPage />} />
            <Route path="mock-tests/result/:attemptId" element={<ExamResultPage />} />
            <Route path="mistakes" element={<MistakeAnalysisPage />} />
            <Route path="vocabulary" element={<VocabularyPage />} />
            <Route path="history" element={<HistoryPage />} />
            <Route path="profile" element={<ProfilePage />} />
          </Route>

          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </Suspense>
    </BrowserRouter>
  );
}

export default App;
