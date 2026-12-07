import { useEffect } from "react";
import { Outlet, useLocation } from "react-router-dom";
import Footer from "./components/layout/Footer";
import Header from "./components/layout/Header";
import Hero from "./components/sections/Hero";
import { LocationProvider } from "./context/LocationContext";

function PublicSiteApp() {
  const location = useLocation();
  const isHome = location.pathname === "/";

  useEffect(() => {
    if (location.pathname) {
      window.scrollTo(0, 0);
    }
  }, [location.pathname]);

  return (
    <LocationProvider>
      <div className="font-sans antialiased text-giget-blue bg-white min-h-screen flex flex-col">
        <Header />
        <main className="flex-grow">
          {isHome ? <Hero /> : null}
          <Outlet />
        </main>
        <Footer />
      </div>
    </LocationProvider>
  );
}

export default PublicSiteApp;
