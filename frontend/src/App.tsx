import { Routes, Route } from 'react-router';

function Home() {
  return (
    <main className="page">
      <h1>Notes</h1>
      <p className="muted">Coming soon.</p>
    </main>
  );
}

export default function App() {
  return (
    <Routes>
      <Route path="*" element={<Home />} />
    </Routes>
  );
}
