import "./store.css";
import TopBar from "./components/TopBar/TopBar";
import Header from "./components/Header/Header";
import Footer from "./components/Footer/Footer";
import StoreMotion from "./components/StoreMotion/StoreMotion";
import CartDrawer from "./components/CartDrawer/CartDrawer";
import StoreToast from "./components/StoreToast/StoreToast";

export default function StoreLayout({ children }: { children: React.ReactNode }) {
    return (
        <div className="store-page">
            <TopBar />
            <Header />
            {children}
            <Footer />
            <StoreMotion />
            <CartDrawer />
            <StoreToast />
        </div>
    );
}