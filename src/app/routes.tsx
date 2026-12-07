import { createBrowserRouter } from "react-router";
import AppShell from "../components/AppShell";
import DesignSystem from "../DesignSystem";
import HomePage from "../pages/HomePage";
import CrmPaymentDemo from "../pages/demos/CrmPaymentDemo";
import DataDashboardDemo from "../pages/demos/DataDashboardDemo";
import RagAgentDemo from "../pages/demos/RagAgentDemo";

export const router = createBrowserRouter([
  {
    path: "/",
    Component: AppShell,
    children: [
      { index: true, Component: HomePage },
      { path: "demos/rag-agent", Component: RagAgentDemo },
      { path: "demos/data-dashboard", Component: DataDashboardDemo },
      { path: "demos/crm-payments", Component: CrmPaymentDemo },
      { path: "design-system", Component: DesignSystem },
      { path: "*", Component: HomePage },
    ],
  },
], { basename: import.meta.env.BASE_URL });
