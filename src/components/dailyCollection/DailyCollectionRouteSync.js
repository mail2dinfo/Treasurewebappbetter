import { useEffect } from "react";
import { useLocation } from "react-router-dom";

const DailyCollectionRouteSync = () => {
  const { pathname } = useLocation();

  useEffect(() => {
    window.dispatchEvent(new Event("dc-route"));
  }, [pathname]);

  return null;
};

export default DailyCollectionRouteSync;
