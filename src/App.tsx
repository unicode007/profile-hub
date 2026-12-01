import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Routes, Route } from "react-router-dom";
import Index from "./pages/Index";
import DataTableDemo from "./pages/DataTableDemo";
import PolicyDemo from "./pages/PolicyDemo";
import DynamicPricingDemo from "./pages/DynamicPricingDemo";
import TenantSignup from "./pages/TenantSignup";
import StandaloneRestaurantPOS from "./pages/StandaloneRestaurantPOS";
import AppLayout from "./components/layout/AppLayout";
import Showcase from "./pages/app/Showcase";
import NotFound from "./pages/NotFound";

const queryClient = new QueryClient();

const App = () => (
  <QueryClientProvider client={queryClient}>
    <TooltipProvider>
      <Toaster />
      <Sonner />
      <BrowserRouter>
        <Routes>
          <Route path="/" element={<Index />} />
          <Route path="/data-table-demo" element={<DataTableDemo />} />
          <Route path="/policy-demo" element={<PolicyDemo />} />
          <Route path="/dynamic-pricing" element={<DynamicPricingDemo />} />
          <Route path="/signup" element={<TenantSignup />} />
          <Route path="/restaurant-pos" element={<StandaloneRestaurantPOS />} />
          <Route path="/app" element={<AppLayout />}>
            <Route index element={<Showcase />} />
            <Route path=":module" element={<Showcase />} />
          </Route>
          {/* ADD ALL CUSTOM ROUTES ABOVE THE CATCH-ALL "*" ROUTE */}
          <Route path="*" element={<NotFound />} />
        </Routes>
      </BrowserRouter>
    </TooltipProvider>
  </QueryClientProvider>
);

export default App;
