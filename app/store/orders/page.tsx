"use client";

import { useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { FiChevronRight, FiMail, FiPackage, FiSearch, FiHash, FiMapPin } from "react-icons/fi";
import { apiErrorMessage, fetchMyOrders, trackOrder, type OrderDetail } from "../lib/storeApi";
import { useCustomerSession } from "../lib/useCustomerSession";
import { useLocale, type TranslationKey } from "../locale/LocaleContext";
import OrderCard from "./OrderCard";
import "./Orders.css";

const TABS: { key: string; label: TranslationKey }[] = [
  { key: "", label: "orders.tabAll" },
  { key: "open", label: "orders.tabOpen" },
  { key: "delivered", label: "orders.tabDelivered" },
  { key: "cancelled", label: "orders.tabCancelled" },
];

function TrackOrderForm() {
  const { t } = useLocale();
  const router = useRouter();
  const [orderNumber, setOrderNumber] = useState("");
  const [email, setEmail] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (busy) return;
    setBusy(true);
    setError(null);
    const number = orderNumber.trim().replace(/^#/, "").toUpperCase();
    if (!number) {
      setError(t("orders.orderNumberHint"));
      setBusy(false);
      return;
    }
    try {
      await trackOrder(number, email.trim());
      router.push(`/store/orders/${encodeURIComponent(number)}?email=${encodeURIComponent(email.trim())}`);
    } catch (trackError) {
      setError(apiErrorMessage(trackError));
      setBusy(false);
    }
  };

  return (
    <div className="orders-lookup">
      <aside className="orders-help">
        <div className="orders-route" aria-hidden="true">
          <FiPackage />
          <svg viewBox="0 0 158 56" fill="none">
            <path d="M2 40 C42 40 27 9 66 9 S86 47 113 47 Q136 47 156 14" stroke="currentColor" strokeWidth="2" strokeDasharray="4 6" strokeLinecap="round" />
          </svg>
          <FiMapPin />
        </div>
        <h2>{t("orders.findNumber")}</h2>
        <p>{t("orders.orderNumberHint")}</p>
        <Link href="/store/contact">{t("orders.contactSupport")} <FiChevronRight aria-hidden="true" /></Link>
      </aside>
      <form className="orders-form" onSubmit={submit} aria-busy={busy}>
        <div>
          <h2>{t("orders.trackTitle")}</h2>
          <p>{t("orders.trackCopy")}</p>
        </div>
        <label>
          {t("orders.orderNumber")}
          <span>
            <FiHash aria-hidden="true" />
            <input required dir="ltr" autoCapitalize="characters" spellCheck={false} autoComplete="off"
              placeholder="OW-XXXXXXXXXXXX" value={orderNumber} onChange={(event) => setOrderNumber(event.target.value)} />
          </span>
        </label>
        <label>
          {t("auth.email")}
          <span>
            <FiMail aria-hidden="true" />
            <input type="email" required dir="ltr" autoComplete="email" placeholder={t("checkout.emailPlaceholder")}
              value={email} onChange={(event) => setEmail(event.target.value)} />
          </span>
        </label>
        {error && <p className="orders-error" role="alert">{error}</p>}
        <button type="submit" className="orders-button" disabled={busy}>
          <FiSearch aria-hidden="true" />{busy ? t("common.loading") : t("orders.track")}
        </button>
      </form>
    </div>
  );
}

function OrderHistory({ token }: { token: string }) {
  const { t } = useLocale();
  const { handleAuthError } = useCustomerSession();
  const [attempt, setAttempt] = useState(0);
  const [tab, setTab] = useState("");
  const [page, setPage] = useState(1);
  const [result, setResult] = useState<{
    key: string;
    orders: OrderDetail[];
    totalPages: number;
    error: string | null;
  } | null>(null);
  const key = `${tab}:${page}:${attempt}`;

  useEffect(() => {
    let cancelled = false;
    fetchMyOrders(token, { status: tab || undefined, page }).then(
      (data) => {
        if (!cancelled) setResult({ key, orders: data.orders, totalPages: data.totalPages, error: null });
      },
      (error: unknown) => {
        if (cancelled || handleAuthError(error)) return;
        setResult({ key, orders: [], totalPages: 0, error: apiErrorMessage(error) });
      },
    );
    return () => {
      cancelled = true;
    };
  }, [token, tab, page, key, handleAuthError]);

  const loading = !result || result.key !== key;

  return (
    <>
      <div className="orders-filters" role="group" aria-label={t("orders.title")}>
        {TABS.map((entry) => (
          <button
            key={entry.key}
            type="button"
            aria-pressed={tab === entry.key}
            className={tab === entry.key ? "is-active" : undefined}
            onClick={() => {
              setTab(entry.key);
              setPage(1);
            }}
          >
            {t(entry.label)}
          </button>
        ))}
      </div>

      {loading ? (
        <p className="orders-state" role="status">{t("common.loading")}</p>
      ) : result.error ? (
        <div className="orders-state">
          <p className="orders-error" role="alert">{result.error}</p>
          <button className="orders-button" type="button" onClick={() => setAttempt((value) => value + 1)}>
            {t("common.retry")}
          </button>
        </div>
      ) : result.orders.length === 0 ? (
        <div className="orders-state">
          <FiPackage size={36} aria-hidden="true" />
          <p>{t("orders.none")}</p>
          <Link href="/store/category" className="orders-button">
            {t("drawer.startShopping")}
          </Link>
        </div>
      ) : (
        <ul className="orders-list">
          {result.orders.map((order) => <OrderCard key={order.orderNumber} order={order} />)}
        </ul>
      )}

      {!loading && result.totalPages > 1 && (
        <nav className="orders-pages" aria-label={t("orders.title")}>
          {Array.from({ length: result.totalPages }, (_, index) => index + 1)
            .filter((number) => number === 1 || number === result.totalPages || Math.abs(number - page) <= 2)
            .map((number) => (
            <button
              key={number}
              type="button"
              className={number === page ? "is-active" : undefined}
              aria-current={number === page ? "page" : undefined}
              onClick={() => { setPage(number); window.scrollTo({ top: 0 }); }}
            >
              {number}
            </button>
          ))}
        </nav>
      )}
    </>
  );
}

export default function OrdersPage() {
  const { t } = useLocale();
  const { token } = useCustomerSession();

  return (
    <section className="orders-page">
      <nav aria-label={t("orders.title")} className="orders-trail">
        <Link href="/">{t("common.home")}</Link><FiChevronRight aria-hidden="true" />
        <span aria-current="page">{t("orders.title")}</span>
      </nav>
      <h1>{t("orders.title")}</h1>
      {token ? <OrderHistory token={token} /> : <TrackOrderForm />}
    </section>
  );
}
