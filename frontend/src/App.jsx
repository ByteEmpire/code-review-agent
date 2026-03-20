import { BrowserRouter, Routes, Route } from "react-router-dom";
import Dashboard from "./pages/Dashboard";
import ReviewDetail from "./pages/ReviewDetail";
import Helpfulness from "./pages/Helpfulness";

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<Dashboard />} />
        <Route path="/review/:id" element={<ReviewDetail />} />
        <Route path="/helpfulness" element={<Helpfulness />} />
      </Routes>
    </BrowserRouter>
  );
}