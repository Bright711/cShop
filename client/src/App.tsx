import { lazy, Suspense } from "react";
import { Outlet, Route, Routes } from "react-router-dom";
import AdminLayout from "@/components/admin/AdminLayout";
import StoreLayout from "@/components/store/StoreLayout";
import Banner from "@/components/Banner";
import DemoNotice from "@/components/DemoNotice";
import Footer from "@/components/Footer";
import Loading from "@/components/Loading";
import Navbar from "@/components/Navbar";
import RequireRole from "@/components/RequireRole";

const AboutPage = lazy(() => import("@/pages/AboutPage"));
const AddProductPage = lazy(() => import("@/pages/AddProductPage"));
const AdminApprovePage = lazy(() => import("@/pages/AdminApprovePage"));
const AdminCouponsPage = lazy(() => import("@/pages/AdminCouponsPage"));
const AdminPage = lazy(() => import("@/pages/AdminPage"));
const AdminOrdersPage = lazy(() => import("@/pages/AdminOrdersPage"));
const AdminProductsPage = lazy(() => import("@/pages/AdminProductsPage"));
const AdminContactMessagesPage = lazy(() => import("@/pages/AdminContactMessagesPage"));
const AdminStoresPage = lazy(() => import("@/pages/AdminStoresPage"));
const CartPage = lazy(() => import("@/pages/CartPage"));
const CreateStorePage = lazy(() => import("@/pages/CreateStorePage"));
const ContactPage = lazy(() => import("@/pages/ContactPage"));
const CustomerAccountPage = lazy(() => import("@/pages/CustomerAccountPage"));
const HomePage = lazy(() => import("@/pages/HomePage"));
const LoadingPage = lazy(() => import("@/pages/LoadingPage"));
const LoginPage = lazy(() => import("@/pages/LoginPage"));
const ManageProductPage = lazy(() => import("@/pages/ManageProductPage"));
const NotFoundPage = lazy(() => import("@/pages/NotFoundPage"));
const OrdersPage = lazy(() => import("@/pages/OrdersPage"));
const PrivacyPage = lazy(() => import("@/pages/PrivacyPage"));
const PricingPage = lazy(() => import("@/pages/PricingPage"));
const ProductPage = lazy(() => import("@/pages/ProductPage"));
const ProfilePage = lazy(() => import("@/pages/ProfilePage"));
const ResetPasswordPage = lazy(() => import("@/pages/ResetPasswordPage"));
const WishlistPage = lazy(() => import("@/pages/WishlistPage"));
const ShopPage = lazy(() => import("@/pages/ShopPage"));
const StoreDashboardPage = lazy(() => import("@/pages/StoreDashboardPage"));
const StoreOrdersPage = lazy(() => import("@/pages/StoreOrdersPage"));
const StoreSettingsPage = lazy(() => import("@/pages/StoreSettingsPage"));
const StoreShopPage = lazy(() => import("@/pages/StoreShopPage"));

function PublicLayout() {
  return (
    <>
      <DemoNotice />
      <Banner />
      <Navbar />
      <Outlet />
      <Footer />
    </>
  );
}

export default function App() {
  return (
    <Suspense fallback={<Loading />}>
      <Routes>
        <Route element={<RequireRole roles={["staff", "admin"]} />}>
          <Route path="/admin" element={<AdminLayout />}>
            <Route index element={<AdminPage />} />
            <Route path="approve" element={<AdminApprovePage />} />
            <Route path="coupons" element={<AdminCouponsPage />} />
            <Route path="orders" element={<AdminOrdersPage />} />
            <Route path="products" element={<AdminProductsPage />} />
            <Route path="contact-messages" element={<AdminContactMessagesPage />} />
            <Route path="stores" element={<AdminStoresPage />} />
          </Route>
        </Route>
        <Route element={<RequireRole roles={["seller"]} />}>
          <Route path="/store" element={<StoreLayout />}>
            <Route index element={<StoreDashboardPage />} />
            <Route path="add-product" element={<AddProductPage />} />
            <Route path="manage-product" element={<ManageProductPage />} />
            <Route path="orders" element={<StoreOrdersPage />} />
            <Route path="settings" element={<StoreSettingsPage />} />
          </Route>
        </Route>
        <Route element={<PublicLayout />}>
          <Route index element={<HomePage />} />
          <Route path="about" element={<AboutPage />} />
          <Route element={<RequireRole roles={["customer", "seller", "staff", "admin"]} />}>
            <Route path="account" element={<CustomerAccountPage />} />
            <Route path="profile" element={<ProfilePage />} />
          </Route>
          <Route path="cart" element={<CartPage />} />
          <Route element={<RequireRole roles={["customer", "seller"]} />}>
            <Route path="create-store" element={<CreateStorePage />} />
          </Route>
          <Route path="contact" element={<ContactPage />} />
          <Route path="loading" element={<LoadingPage />} />
          <Route path="login" element={<LoginPage />} />
          <Route path="orders" element={<OrdersPage />} />
          <Route path="pricing" element={<PricingPage />} />
          <Route path="privacy" element={<PrivacyPage />} />
          <Route path="product/:productId" element={<ProductPage />} />
          <Route path="reset-password" element={<ResetPasswordPage />} />
          <Route path="shop" element={<ShopPage />} />
          <Route path="shop/:username" element={<StoreShopPage />} />
          <Route path="wishlist" element={<WishlistPage />} />
          <Route path="*" element={<NotFoundPage />} />
        </Route>
      </Routes>
    </Suspense>
  );
}
