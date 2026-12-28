import { useState } from "react";
import Dashboard from "./pages/Dashboard";
import EarthquakeDashboard from "./pages/EarthquakeDashboard";
import Sidebar from "./components/Sidebar";
import { usePlaceAlerts } from "./utils/alerts";
import Overview from "./pages/Overview";
import Replay from "./pages/Replay";
import SavedPlaces from "./pages/SavedPlaces";
import AirQualityDashboard from "./pages/AirQualityDashboard"
import "./App.css";


function App() {
  const [activePage, setActivePage] = useState("wildfires");
  usePlaceAlerts();

  return (
    <div className="app-shell">
      <Sidebar activePage={activePage} onNavigate={setActivePage} />
      {activePage === "wildfires"   && <Dashboard />}
      {activePage === "earthquakes" && <EarthquakeDashboard />}
      {activePage === "air-quality" && <AirQualityDashboard />}
      {activePage === "overview"    && <Overview />}
      {activePage === "replay"      && <Replay />}
      {activePage === "places"      && <SavedPlaces />}
    </div>
  );
}

export default App;