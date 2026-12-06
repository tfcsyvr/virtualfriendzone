import { Toaster } from "@/components/ui/toaster";
import { QueryClientProvider } from "@tanstack/react-query";
import { queryClientInstance } from "@/lib/query-client";
import { pagesConfig } from "./pages.config";
// HashRouter: the app lives on one WordPress page, so routes use #/Page and never
// collide with WordPress permalinks or need server rewrite rules.
import { HashRouter as Router, Route, Routes } from "react-router-dom";
import PageNotFound from "./lib/PageNotFound";
import { AuthProvider } from "@/lib/AuthContext";
import { HeaderProvider } from "@/lib/HeaderContext";
import ProtectedRoute from "@/components/ProtectedRoute";
import LoginRequired from "./pages/LoginRequired.jsx";
import Pricing from "./pages/Pricing.jsx";
import Terms from "./pages/Terms.jsx";
import Privacy from "./pages/Privacy.jsx";
import Cookies from "./pages/Cookies.jsx";

const { Pages, Layout, mainPage } = pagesConfig;
const mainPageKey = mainPage ?? Object.keys(Pages)[0];
const MainPage = mainPageKey ? Pages[mainPageKey] : () => null;

const LayoutWrapper = ({ children, currentPageName }) =>
  Layout ? <Layout currentPageName={currentPageName}>{children}</Layout> : <>{children}</>;

const AppRoutes = () => (
  <Routes>
    {/* Public info pages */}
    <Route path="/pricing" element={<LayoutWrapper currentPageName="pricing"><Pricing /></LayoutWrapper>} />
    <Route path="/terms" element={<LayoutWrapper currentPageName="terms"><Terms /></LayoutWrapper>} />
    <Route path="/privacy" element={<LayoutWrapper currentPageName="privacy"><Privacy /></LayoutWrapper>} />
    <Route path="/cookies" element={<LayoutWrapper currentPageName="cookies"><Cookies /></LayoutWrapper>} />

    {/* App routes: require a WordPress login */}
    <Route element={<ProtectedRoute unauthenticatedElement={<LayoutWrapper currentPageName="login"><LoginRequired /></LayoutWrapper>} />}>
      <Route path="/" element={<LayoutWrapper currentPageName={mainPageKey}><MainPage /></LayoutWrapper>} />
      {Object.entries(Pages).map(([path, Page]) => (
        <Route key={path} path={`/${path}`} element={<LayoutWrapper currentPageName={path}><Page /></LayoutWrapper>} />
      ))}
    </Route>

    <Route path="*" element={<PageNotFound />} />
  </Routes>
);

export default function App() {
  return (
    <AuthProvider>
      <HeaderProvider>
        <QueryClientProvider client={queryClientInstance}>
          <Router>
            <AppRoutes />
          </Router>
          <Toaster />
        </QueryClientProvider>
      </HeaderProvider>
    </AuthProvider>
  );
}
