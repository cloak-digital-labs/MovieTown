import { lazy, Suspense } from 'react';
import { Navigate, Route, Routes } from 'react-router-dom';
import ErrorBoundary from './components/ErrorBoundary.jsx';
import Layout from './components/Layout.jsx';
import ProtectedRoute from './components/ProtectedRoute.jsx';

// Automatically recover once from stale chunk hashes after a new deployment.
function lazyWithReload(importer, key) {
  return lazy(async () => {
    const flag = `mt-chunk-retry:${key}`;
    try {
      const module = await importer();
      try {
        sessionStorage.removeItem(flag);
      } catch {
        // Storage can be unavailable in privacy modes; ignore.
      }
      return module;
    } catch (error) {
      try {
        if (!sessionStorage.getItem(flag)) {
          sessionStorage.setItem(flag, '1');
          window.location.reload();
          return new Promise(() => {});
        }
        sessionStorage.removeItem(flag);
      } catch {
        // Ignore storage failures and surface the original error.
      }
      throw error;
    }
  });
}

const Home = lazyWithReload(() => import('./pages/Home.jsx'), 'home');
const Trending = lazyWithReload(() => import('./pages/Trending.jsx'), 'trending');
const Browse = lazyWithReload(() => import('./pages/Browse.jsx'), 'browse');
const GenreCollection = lazyWithReload(() => import('./pages/GenreCollection.jsx'), 'genre-collection');
const Genres = lazyWithReload(() => import('./pages/Genres.jsx'), 'genres');
const Search = lazyWithReload(() => import('./pages/Search.jsx'), 'search');
const Details = lazyWithReload(() => import('./pages/Details.jsx'), 'details');
const Watch = lazyWithReload(() => import('./pages/Watch.jsx'), 'watch');
const Watchlist = lazyWithReload(() => import('./pages/Watchlist.jsx'), 'watchlist');
const Profile = lazyWithReload(() => import('./pages/Profile.jsx'), 'profile');
const Auth = lazyWithReload(() => import('./pages/Auth.jsx'), 'auth');
const ForgotPassword = lazyWithReload(() => import('./pages/ForgotPassword.jsx'), 'forgot-password');
const ResetPassword = lazyWithReload(() => import('./pages/ResetPassword.jsx'), 'reset-password');
const Admin = lazyWithReload(() => import('./pages/Admin.jsx'), 'admin');
const NotFound = lazyWithReload(() => import('./pages/NotFound.jsx'), 'not-found');

export default function App() {
  return (
    <ErrorBoundary>
      <Suspense fallback={<div className="min-h-screen bg-ink-950" aria-hidden="true" />}>
        <Routes>
          <Route element={<Layout />}>
            <Route index element={<Home />} />
            <Route path="trending" element={<Trending />} />
            <Route path="movies" element={<Browse mediaType="movie" />} />
            <Route path="catalog" element={<Navigate to="/movies" replace />} />
            <Route path="tv" element={<Browse mediaType="tv" />} />
            <Route path="genres" element={<Genres />} />
            <Route path="genre/:slug" element={<GenreCollection />} />
            <Route path="search" element={<Search />} />
            <Route path="title/:mediaType/:id" element={<Details />} />
            <Route path="watch/:mediaType/:id" element={<Watch />} />
            <Route
              path="watchlist"
              element={<ProtectedRoute><Watchlist /></ProtectedRoute>}
            />
            <Route
              path="profile"
              element={<ProtectedRoute><Profile /></ProtectedRoute>}
            />
            <Route
              path="admin"
              element={<ProtectedRoute adminOnly><Admin /></ProtectedRoute>}
            />
            <Route path="login" element={<Auth mode="login" />} />
            <Route path="register" element={<Auth mode="register" />} />
            <Route path="forgot-password" element={<ForgotPassword />} />
            <Route path="reset-password" element={<ResetPassword />} />
            <Route path="*" element={<NotFound />} />
          </Route>
        </Routes>
      </Suspense>
    </ErrorBoundary>
  );
}
