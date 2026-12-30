import { lazy, Suspense } from 'react';
import { Route, Routes } from 'react-router-dom';
import Layout from './components/Layout.jsx';
import { PageSkeleton } from './components/Skeleton.jsx';

const Home = lazy(() => import('./pages/Home.jsx'));
const Browse = lazy(() => import('./pages/Browse.jsx'));
const Genres = lazy(() => import('./pages/Genres.jsx'));
const Search = lazy(() => import('./pages/Search.jsx'));
const Details = lazy(() => import('./pages/Details.jsx'));
const Watch = lazy(() => import('./pages/Watch.jsx'));
const Auth = lazy(() => import('./pages/Auth.jsx'));
const Profile = lazy(() => import('./pages/Profile.jsx'));
const Admin = lazy(() => import('./pages/Admin.jsx'));
const StaticPage = lazy(() => import('./pages/Static.jsx'));
const ErrorPage = lazy(() => import('./pages/ErrorPage.jsx'));

export default function App() {
  return <Suspense fallback={<PageSkeleton />}><Routes><Route element={<Layout />}>
    <Route path="/" element={<Home />} />
    <Route path="/movies" element={<Browse type="movie" />} />
    <Route path="/tv" element={<Browse type="tv" />} />
    <Route path="/genres" element={<Genres />} />
    <Route path="/search" element={<Search />} />
    <Route path="/title/:mediaType/:id" element={<Details />} />
    <Route path="/watch/:mediaType/:id" element={<Watch />} />
    <Route path="/login" element={<Auth mode="login" />} />
    <Route path="/register" element={<Auth mode="register" />} />
    <Route path="/forgot-password" element={<Auth mode="forgot" />} />
    <Route path="/profile" element={<Profile />} />
    <Route path="/admin/*" element={<Admin />} />
    <Route path="/about" element={<StaticPage type="about" />} />
    <Route path="/contact" element={<StaticPage type="contact" />} />
    <Route path="/faq" element={<StaticPage type="faq" />} />
    <Route path="/terms" element={<StaticPage type="terms" />} />
    <Route path="/privacy" element={<StaticPage type="privacy" />} />
    <Route path="/403" element={<ErrorPage code={403} />} />
    <Route path="/500" element={<ErrorPage code={500} />} />
    <Route path="*" element={<ErrorPage code={404} />} />
  </Route></Routes></Suspense>;
}
