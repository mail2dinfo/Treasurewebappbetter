import { useEffect } from "react";
import { useLocation } from "react-router-dom";

const ChitFundRouteSync = () => {
  const { pathname } = useLocation();

  useEffect(() => {
    window.dispatchEvent(new Event("chit-route"));
  }, [pathname]);

  return null;
};

export default ChitFundRouteSync;
