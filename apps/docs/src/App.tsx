import { Navigate, Route, Routes, useParams } from "react-router";
import { DocsLayout } from "@/components/layout";
import { findPage } from "@/lib/nav";
import Home from "@/pages/home";

function DocRoute() {
  const { slug = "" } = useParams();
  const page = findPage(slug);
  if (!page) return <Navigate to="/docs/introduction" replace />;
  const Content = page.component;
  return (
    <DocsLayout page={page} section={page.section}>
      <Content />
    </DocsLayout>
  );
}

export default function App() {
  return (
    <Routes>
      <Route path="/" element={<Home />} />
      <Route path="/docs" element={<Navigate to="/docs/introduction" replace />} />
      <Route path="/docs/:slug" element={<DocRoute />} />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
