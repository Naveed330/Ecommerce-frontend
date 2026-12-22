"use client";
import { useEffect } from "react";
import "./store/store.css";
import TopBar from "./store/components/TopBar/TopBar";
import Header from "./store/components/Header/Header";
import Footer from "./store/components/Footer/Footer";
import StoreHome from "./store/components/StoreHome/StoreHome";
import StoreMotion from "./store/components/StoreMotion/StoreMotion";
import CartDrawer from "./store/components/CartDrawer/CartDrawer";
import StoreToast from "./store/components/StoreToast/StoreToast";
import { useDispatch } from "react-redux";
import type { AppDispatch } from "./redux/store";
import { getPublicData } from "./redux/slices/getPublicSlice";
import { getPublicCategory } from "./redux/slices/publicCategory";
import { fetchLandingPage } from "./redux/slices/landingPageSlice";

// Website landing page, rendered at the root route ("/").
export default function Home() {
  const dispatch = useDispatch<AppDispatch>();

  useEffect(() => {
    dispatch(getPublicData());
    dispatch(getPublicCategory());
    dispatch(fetchLandingPage());
    // Refresh published campaigns while the storefront is open, including scheduled changes.
    const refreshLandingPage = () => {
      if (document.visibilityState === "visible") dispatch(fetchLandingPage());
    };
    const timer = window.setInterval(refreshLandingPage, 60_000);
    document.addEventListener("visibilitychange", refreshLandingPage);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", refreshLandingPage);
    };
  }, [dispatch]);

  return (
    <div className="store-page">
      <TopBar />
      <Header />
      <main className="store-route">
        <StoreHome />
      </main>
      <Footer />
      <StoreMotion />
      <CartDrawer />
      <StoreToast />
    </div>
  );
}
