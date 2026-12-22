"use client";

import { use, useEffect, useMemo, useState, type FormEvent } from "react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useSelector } from "react-redux";
import { Elements, PaymentElement, useElements, useStripe } from "@stripe/react-stripe-js";
import type { Appearance } from "@stripe/stripe-js";
import {
  FiAlertCircle,
  FiCheck,
  FiChevronDown,
  FiMapPin,
  FiCreditCard,
  FiArrowLeft,
  FiHeadphones,
  FiLock,
  FiShield,
  FiShoppingBag,
} from "react-icons/fi";
import "./Checkout.css";
import { useLocale } from "../locale/LocaleContext";
import type { RootState } from "@/app/redux/store";
import { shippingFor } from "@/app/redux/slices/storeCartSlice";
import { BUY_NOW_CATALOG, GOVERNMENTS, PAYMENT_FEES, VAT_RATE, type CheckoutItem } from "./checkoutData";
import CheckoutAuthModal from "./CheckoutAuthModal";
import { fetchAddresses, type CustomerAddress } from "../lib/storeApi";
import {
  createPaymentSession,
  fetchCheckoutQuote,
  getStripeClient,
  placeOfflineOrder,
  rememberOrderedLines,
  rememberOrderAccess,
  type CheckoutApiError,
  type CheckoutLineInput,
  type CheckoutQuote,
  type CheckoutTotals,
  type PaymentSession,
  type ShippingDetails,
  type StorePaymentMethod,
} from "./stripeCheckoutApi";
import type { TranslationKey } from "../locale/LocaleContext";

type SearchParams = Promise<{ [key: string]: string | string[] | undefined }>;

const DETAILS_FORM_ID = "store-co-details-form";
const PAYMENT_FORM_ID = "store-co-payment-form";
const QUOTE_DEBOUNCE_MS = 250;

const DIRHAM_SIZES = {
  sm: { src: "/store/checkout/dirham-sm.svg", width: 16, height: 13 },
  md: { src: "/store/checkout/dirham-md.svg", width: 16, height: 14 },
  lg: { src: "/store/checkout/dirham-lg.svg", width: 24, height: 21 },
} as const;

const STRIPE_APPEARANCE: Appearance = {
  theme: "stripe",
  variables: {
    colorPrimary: "#ff5331",
    colorBackground: "#ffffff",
    colorText: "#1a1a1a",
    colorTextSecondary: "#6d717f",
    colorDanger: "#c0392b",
    fontFamily: "Inter, system-ui, -apple-system, 'Segoe UI', sans-serif",
    borderRadius: "12px",
    fontSizeBase: "15px",
    spacingUnit: "4px",
  },
  rules: {
    ".Input": {
      border: "1px solid #e5e7ea",
      boxShadow: "0 1px 2px rgba(19, 25, 39, 0.04)",
    },
    ".Input:focus": {
      border: "1px solid #ff5331",
      boxShadow: "0 0 0 3px rgba(255, 83, 49, 0.14)",
    },
    ".Input--invalid": {
      border: "1px solid #c0392b",
      boxShadow: "0 0 0 2px rgba(192, 57, 43, 0.12)",
    },
    ".Label": { color: "#424957", fontSize: "13px", fontWeight: "500" },
    ".Tab": {
      border: "1px solid #e5e7ea",
      boxShadow: "none",
      backgroundColor: "#f9fafb",
    },
    ".Tab:hover": { border: "1px solid #b9bec8" },
    ".Tab--selected": {
      border: "1px solid #ff5331",
      boxShadow: "0 0 0 1px #ff5331",
      backgroundColor: "#ffffff",
    },
  },
};

function Price({
  amount,
  size = "md",
}: {
  amount: number;
  size?: keyof typeof DIRHAM_SIZES;
}) {
  const { currency, convertPrice, formatPrice } = useLocale();

  if (currency !== "AED") {
    return (
      <span className={`store-co-price is-${size}`}>{formatPrice(amount)}</span>
    );
  }

  const icon = DIRHAM_SIZES[size];
  return (
    <span className={`store-co-price is-${size}`}>
      <Image src={icon.src} alt="AED" width={icon.width} height={icon.height} />
      {new Intl.NumberFormat("en-AE", { maximumFractionDigits: 2 }).format(
        convertPrice(amount),
      )}
    </span>
  );
}

const formatChargeAmount = (amount: number, currency: string) =>
  new Intl.NumberFormat("en-AE", { style: "currency", currency }).format(amount);

type PaymentOption = {
  id: StorePaymentMethod;
  title: TranslationKey;
  note: TranslationKey;
};

const PAYMENT_OPTIONS: PaymentOption[] = [
  { id: "STRIPE", title: "checkout.methodCard", note: "checkout.cardOnlyNote" },
];

function MethodLogo({ id }: { id: StorePaymentMethod }) {
  switch (id) {
    case "STRIPE":
      return (
        <span className="store-co-method-logos">
          <Image src="/store/icons/payment-visa.svg" alt="Visa" width={36} height={24} />
          <Image src="/store/icons/payment-applepay.svg" alt="Apple Pay" width={36} height={25} />
          <Image src="/store/icons/payment-googlepay.svg" alt="Google Pay" width={44} height={25} />
        </span>
      );
    default:
      return (
        <span className="store-co-method-glyph">
          <Image src="/store/checkout/method-cash.svg" alt="" width={24} height={24} />
        </span>
      );
  }
}

// Display-only estimate of what `method` would cost, derived from the last server quote (which is
// authoritative once that method is selected): only lines payable with the method count.
const estimateTotals = (
  quote: CheckoutQuote,
  method: StorePaymentMethod,
): CheckoutTotals => {
  const payable = quote.items.filter((line) => line.available && line.paymentMethods.includes(method));
  const subtotal = payable.reduce((sum, line) => sum + line.lineTotal, 0);
  const promoRate = quote.totals.subtotal > 0 ? quote.totals.discount / quote.totals.subtotal : 0;
  const round = (amount: number) => Math.round((amount + Number.EPSILON) * 100) / 100;
  const discount = round(subtotal * promoRate);
  const shipping = subtotal > 0 ? shippingFor(subtotal, payable) : 0;
  const tax = round((subtotal - discount) * (quote.taxDetails?.rate ?? VAT_RATE));
  const paymentFee = subtotal > 0 ? PAYMENT_FEES[method] ?? 0 : 0;
  return { subtotal, discount, shipping, tax, paymentFee, grandTotal: round(subtotal - discount + shipping + tax + paymentFee) };
};

const resolveBuyNowItems = (params: {
  [key: string]: string | string[] | undefined;
}): CheckoutItem[] | null => {
  const text = (key: string) => (typeof params[key] === "string" ? (params[key] as string) : undefined);
  const productId = text("product");
  if (!productId) return null;

  const qty = Number(text("qty") ?? 1);
  const quantity = Number.isFinite(qty) && qty > 0 ? Math.min(Math.floor(qty), 99) : 1;
  const size = text("size");

  const demo = BUY_NOW_CATALOG[productId];
  if (demo) return [{ ...demo, quantity, size }];

  // Catalog product from the product page. Name/image/price are display-only; the server re-prices the line.
  const variantId = text("variant");
  const price = Number(text("price") ?? 0);
  return [
    {
      id: `${productId}::${variantId ?? ""}`,
      productId,
      variantId,
      freeDelivery: text("freeDelivery") === "1",
      name: text("name") ?? "",
      image: text("image") || "/store/images/product-midnight.png",
      price: Number.isFinite(price) ? price : 0,
      quantity,
      size,
    },
  ];
};

const emptyDetails = {
  email: "",
  fullName: "",
  phone: "",
  street: "",
  government: "",
  area: "",
  notes: "",
};

// Maps a saved account address onto the checkout form (city/area only when they're known options).
const detailsFromAddress = (address: CustomerAddress) => {
  const government = GOVERNMENTS[address.city] ? address.city : "";
  return {
    fullName: [address.firstName, address.lastName].filter(Boolean).join(" "),
    phone: address.phone,
    street: [address.addressLine1, address.addressLine2].filter(Boolean).join(", "),
    government,
    area: government && GOVERNMENTS[government].includes(address.state) ? address.state : "",
  };
};

type CheckoutDetails = typeof emptyDetails;
type ActiveSession = PaymentSession & { signature: string };
type QuoteResult = { key: string; quote: CheckoutQuote | null; error: CheckoutApiError | null };

/** Card / wallet form rendered inside Stripe <Elements>. */
function StripePaymentForm({
  session,
  details,
  fromCart,
  paying,
  onPayingChange,
}: {
  session: ActiveSession;
  details: CheckoutDetails;
  fromCart: boolean;
  paying: boolean;
  onPayingChange: (paying: boolean) => void;
}) {
  const stripe = useStripe();
  const elements = useElements();
  const router = useRouter();
  const { t } = useLocale();
  const [ready, setReady] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!stripe || !elements || paying) return;

    onPayingChange(true);
    setError(null);

    const resultParams = new URLSearchParams({
      order: session.orderNumber,
      ...(fromCart ? { cart: "1" } : {}),
    });
    const returnUrl = `${window.location.origin}/store/checkout/success?${resultParams}`;

    // Cards complete in place; 3-D Secure and some wallets redirect to return_url instead.
    try {
      const { error: confirmError } = await stripe.confirmPayment({
        elements,
        confirmParams: { return_url: returnUrl },
        redirect: "if_required",
      });
      if (confirmError) {
        setError(confirmError.message || t("checkout.paymentFailed"));
        onPayingChange(false);
        return;
      }
      router.push(`/store/checkout/success?${resultParams}`);
    } catch {
      setError(t("checkout.paymentFailed"));
      onPayingChange(false);
    }
  };

  return (
    <form
      id={PAYMENT_FORM_ID}
      className="store-co-stripe-form"
      onSubmit={handleSubmit}
      aria-busy={!ready}
    >
      {!ready && (
        <div className="store-co-stripe-skeleton" aria-hidden="true">
          <span />
          <span />
          <span />
        </div>
      )}
      <PaymentElement
        onReady={() => setReady(true)}
        options={{
          layout: { type: "tabs", defaultCollapsed: false },
          wallets: { applePay: "never", googlePay: "never" },
          defaultValues: {
            billingDetails: {
              name: details.fullName,
              email: details.email,
              phone: details.phone,
            },
          },
        }}
      />

      {error && (
        <p className="store-co-alert is-error" role="alert">
          <FiAlertCircle size={16} aria-hidden="true" />
          {error}
        </p>
      )}

      <button
        type="submit"
        className={`store-co-black-btn is-pay${paying ? " is-processing" : ""}`}
        disabled={!stripe || !ready || paying}
      >
        {paying ? (
          <>
            <span className="store-co-spinner" aria-hidden="true" />
            {t("checkout.processing")}
          </>
        ) : (
          <>
            <FiLock size={16} aria-hidden="true" />
            {t("checkout.payNow", {
              amount: formatChargeAmount(session.totals.grandTotal, session.currency),
            })}
          </>
        )}
      </button>
    </form>
  );
}

export default function CheckoutPage({
  searchParams,
}: {
  searchParams: SearchParams;
}) {
  const params = use(searchParams);
  const router = useRouter();
  const { t, localize, language, formatPrice, currency: displayCurrency } = useLocale();
  const cartItems = useSelector((state: RootState) => state.storeCart.items);
  const customerToken = useSelector((state: RootState) => state.storeCustomer.token);
  const customer = useSelector((state: RootState) => state.storeCustomer.customer);
  const [savedAddresses, setSavedAddresses] = useState<CustomerAddress[]>([]);
  const [addressId, setAddressId] = useState("");

  const buyNowItems = useMemo(() => resolveBuyNowItems(params), [params]);
  const fromCart = buyNowItems === null;
  const items: CheckoutItem[] = useMemo(
    () =>
      buyNowItems?.map((item) => ({ ...item, name: localize(item.name) })) ??
      cartItems.map((item) => ({
        id: item.key,
        productId: item.id,
        freeDelivery: item.freeDelivery,
        variantId: item.variantId,
        name: localize(item.name, item),
        image: item.image,
        price: item.price,
        quantity: item.quantity,
        size: item.variant,
      })),
    [buyNowItems, cartItems, localize],
  );

  const [details, setDetails] = useState<CheckoutDetails>(() => ({
    ...emptyDetails,
    email: customer?.email ?? "",
    fullName: [customer?.firstName, customer?.lastName].filter(Boolean).join(" "),
    phone: customer?.phone ?? "",
  }));
  const [promoInput, setPromoInput] = useState("");
  const [promoCode, setPromoCode] = useState("");
  const [quoteAttempt, setQuoteAttempt] = useState(0);
  const [quoteResult, setQuoteResult] = useState<QuoteResult | null>(null);
  const [session, setSession] = useState<ActiveSession | null>(null);
  const [sessionError, setSessionError] = useState<string | null>(null);
  const [preparing, setPreparing] = useState(false);
  const [paying, setPaying] = useState(false);
  const [method, setMethod] = useState<StorePaymentMethod>("STRIPE");
  const [showAuthModal, setShowAuthModal] = useState(false);

  const lineInputs: CheckoutLineInput[] = useMemo(
    () =>
      items.map((item) => ({
        productId: item.productId,
        variantId: item.variantId,
        variantLabel: item.size,
        quantity: item.quantity,
      })),
    [items],
  );
  const quoteKey = JSON.stringify([lineInputs, promoCode, method, quoteAttempt]);

  // Server-side pricing is the source of truth; refresh it whenever the bag, promo or payment method changes.
  useEffect(() => {
    if (lineInputs.length === 0) return undefined;
    let cancelled = false;
    const timer = window.setTimeout(() => {
      fetchCheckoutQuote(lineInputs, promoCode, method).then(
        (quote) => {
          if (!cancelled) setQuoteResult({ key: quoteKey, quote, error: null });
        },
        (error: CheckoutApiError) => {
          if (!cancelled) setQuoteResult({ key: quoteKey, quote: null, error });
        },
      );
    }, QUOTE_DEBOUNCE_MS);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [lineInputs, promoCode, method, quoteKey]);

  // Signed-in shoppers start from their default saved address.
  useEffect(() => {
    if (!customerToken) return undefined;
    let cancelled = false;
    fetchAddresses(customerToken).then(
      (list) => {
        if (cancelled) return;
        setSavedAddresses(list);
        const preferred = list.find((address) => address.isDefaultShipping) ?? list[0];
        if (preferred) {
          setAddressId(preferred._id);
          setDetails((current) => (current.street ? current : { ...current, ...detailsFromAddress(preferred) }));
        }
      },
      () => undefined,
    );
    return () => {
      cancelled = true;
    };
  }, [customerToken]);

  const quoteLoading = !quoteResult || quoteResult.key !== quoteKey;
  const quote = quoteLoading ? null : quoteResult.quote;
  const quoteError = quoteLoading ? null : quoteResult.error;
  // Keep showing the previous quote while a new one loads so switching methods doesn't flicker.
  const shownQuote = quote ?? quoteResult?.quote ?? null;

  const localSubtotal = items.reduce((sum, item) => sum + item.price * item.quantity, 0);
  const localFee = PAYMENT_FEES[method] ?? 0;
  const totals: CheckoutTotals = shownQuote
    ? quote
      ? quote.totals
      : estimateTotals(shownQuote, method)
    : {
        subtotal: localSubtotal,
        discount: 0,
        shipping: shippingFor(localSubtotal, items),
        tax: localSubtotal * VAT_RATE,
        paymentFee: localFee,
        grandTotal: localSubtotal + shippingFor(localSubtotal, items) + localSubtotal * VAT_RATE + localFee,
      };
  const chargeCurrency = shownQuote?.currency ?? "AED";
  const vatRate = shownQuote?.taxDetails?.rate ?? VAT_RATE;
  const promoStatus = promoCode && quote ? quote.promo.status : "idle";

  // Lines the selected method can pay for; the rest stay in the bag for a later order.
  const isPayable = (index: number, paymentMethod: StorePaymentMethod) => {
    const line = shownQuote?.items[index];
    if (!line || line.productId !== items[index]?.productId) return true;
    return line.available && line.paymentMethods.includes(paymentMethod);
  };
  const orderItems = items.filter((_, index) => isPayable(index, method));
  const heldItems = items.filter((_, index) => !isPayable(index, method));
  const methodAvailable = (paymentMethod: StorePaymentMethod) =>
    !shownQuote || items.some((_, index) => isPayable(index, paymentMethod));
  const methodTotal = (paymentMethod: StorePaymentMethod) =>
    paymentMethod === method || !shownQuote
      ? totals.grandTotal
      : estimateTotals(shownQuote, paymentMethod).grandTotal;

  const signature = JSON.stringify([lineInputs, promoCode, details]);
  const sessionActive = Boolean(session && session.signature === signature);

  const updateDetails = (field: keyof CheckoutDetails, value: string) =>
    setDetails((current) => ({
      ...current,
      [field]: value,
      ...(field === "government" ? { area: "" } : {}),
    }));

  const shippingAddress = (): ShippingDetails => ({
    fullName: details.fullName.trim(),
    phone: details.phone.trim(),
    street: details.street.trim(),
    city: details.government,
    area: details.area,
    notes: details.notes.trim(),
  });

  const describeError = (error: CheckoutApiError) =>
    error.status === 503 ? t("checkout.paymentsUnavailable") : error.message;

  const startCardPayment = (token: string | null, email: string) => {
    createPaymentSession({
      items: lineInputs,
      promoCode,
      email: email.trim(),
      shippingAddress: shippingAddress(),
      // Lets the server update the existing PaymentIntent instead of creating another one.
      orderNumber: session?.orderNumber,
      accessToken: session?.accessToken,
    }, token)
      .then((created) => {
        rememberOrderAccess(created.orderNumber, created.accessToken);
        if (fromCart) rememberOrderedLines(created.orderNumber, orderItems.map((item) => item.id));
        setSession({ ...created, signature });
      })
      .catch((error: CheckoutApiError) => setSessionError(describeError(error)))
      .finally(() => setPreparing(false));
  };

  const placeOrder = (
    paymentMethod: Exclude<StorePaymentMethod, "STRIPE">,
    token: string | null,
    email: string,
  ) => {
    placeOfflineOrder({
      paymentMethod,
      items: lineInputs,
      promoCode,
      email: email.trim(),
      shippingAddress: shippingAddress(),
      // Retires any card payment the shopper opened earlier so it can't be charged twice.
      orderNumber: session?.orderNumber,
      accessToken: session?.accessToken,
    }, token)
      .then((placed) => {
        rememberOrderAccess(placed.orderNumber, placed.accessToken);
        if (fromCart) rememberOrderedLines(placed.orderNumber, orderItems.map((item) => item.id));
        const resultParams = new URLSearchParams({
          order: placed.orderNumber,
          ...(fromCart ? { cart: "1" } : {}),
        });
        router.push(`/store/checkout/success?${resultParams}`);
      })
      .catch((error: CheckoutApiError) => {
        setSessionError(describeError(error));
        setPreparing(false);
      });
  };

  const continueCheckout = (token: string | null, email = details.email) => {
    setPreparing(true);
    setSessionError(null);
    if (method === "STRIPE") startCardPayment(token, email);
    else placeOrder(method, token, email);
  };

  const handleDetailsSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (preparing || !quote) return;
    if (!customerToken) {
      setShowAuthModal(true);
      return;
    }
    continueCheckout(customerToken, customer?.email || details.email);
  };

  const handleAuthenticated = (authenticated: { token: string; customer: { email: string } }) => {
    setShowAuthModal(false);
    setDetails((current) => ({ ...current, email: authenticated.customer.email }));
    continueCheckout(authenticated.token, authenticated.customer.email);
  };

  const selectMethod = (next: StorePaymentMethod) => {
    if (!methodAvailable(next)) return;
    setMethod(next);
    setSessionError(null);
  };

  const applyPromo = () => setPromoCode(promoInput.trim().toUpperCase());

  if (items.length === 0) {
    return (
      <section className="store-co store-co-success store-co-empty-checkout">
        <div className="store-co-success-card is-empty">
          <span className="store-co-empty-icon" aria-hidden="true">
            <FiShoppingBag size={36} />
          </span>
          <h1>{t("cart.empty")}</h1>
          <p className="store-co-success-note">{t("checkout.emptyBag")}</p>
          <div className="store-co-success-actions">
            <Link href="/store/category" className="store-solid-btn">
              {t("drawer.startShopping")}
            </Link>
          </div>
        </div>
      </section>
    );
  }

  const steps: { label: string; state: "done" | "active" | "todo" }[] = [
    { label: t("checkout.stepBag"), state: "done" },
    { label: t("checkout.stepShipping"), state: sessionActive ? "done" : "active" },
    { label: t("checkout.stepPayment"), state: sessionActive ? "active" : "todo" },
    { label: t("checkout.stepReview"), state: "todo" },
  ];
  const itemCount = orderItems.reduce((sum, item) => sum + item.quantity, 0);
  const canContinue = Boolean(quote) && orderItems.length > 0 && !preparing && !paying;
  const selectedOption = PAYMENT_OPTIONS.find((option) => option.id === method) ?? PAYMENT_OPTIONS[0];
  const methodName = t(selectedOption.title);

  return (
    <section className="store-co store-co-checkout">
      <header className="store-co-header">
        <div className="store-co-header-copy">
          <div className="store-co-context">
            {fromCart && (
              <Link href="/store/cart"><FiArrowLeft aria-hidden="true" />{t("cart.title")}</Link>
            )}
            <span className="store-co-eyebrow">
              <FiLock size={13} aria-hidden="true" />
              {t("checkout.secureCheckout")}
            </span>
          </div>
          <h1>{t("checkout.title")}</h1>
          <p>{t("checkout.subtitle")}</p>
        </div>

        <ol className="store-co-steps">
          {steps.map((step, index) => (
            <li
              key={step.label}
              className={`store-co-step-pill is-${step.state}`}
              aria-current={step.state === "active" ? "step" : undefined}
            >
              <span className="store-co-step-dot">
                {step.state === "done" ? <FiCheck size={13} aria-hidden="true" /> : index + 1}
              </span>
              <span>{step.label}</span>
            </li>
          ))}
        </ol>
      </header>

      <a className="store-co-summary-jump" href="#checkout-summary">
        <span><FiShoppingBag aria-hidden="true" />{t("summary.orderSummary")}</span>
        <strong>{quoteLoading ? t("common.loading") : formatPrice(totals.grandTotal)}</strong>
        <FiChevronDown aria-hidden="true" />
      </a>

      <div className="store-co-layout">
        <div className="store-co-main">
          {/* ---------- Step 1: Contact & shipping ---------- */}
          <section className="store-co-card store-co-section">
            <div className="store-co-section-head">
              <span className={`store-co-section-num${sessionActive ? " is-done" : ""}`}>
                {sessionActive ? <FiCheck size={16} aria-hidden="true" /> : <FiMapPin size={18} aria-hidden="true" />}
              </span>
              <div className="store-co-section-titles">
                <h2>{t("checkout.shipping")}</h2>
                <p>{t("checkout.shippingHint")}</p>
              </div>
            </div>

            <form
              id={DETAILS_FORM_ID}
              className="store-co-form store-co-details"
              onSubmit={handleDetailsSubmit}
            >
              {customer && (
                <div className="store-co-account">
                  <span>{t("checkout.signedInAs", { email: customer.email })}</span>
                </div>
              )}
              {savedAddresses.length > 0 && (
                <label className="store-co-field">
                  <span>{t("checkout.savedAddress")}</span>
                  <span className="store-co-select">
                    <select
                      value={addressId}
                      onChange={(e) => {
                        const address = savedAddresses.find((entry) => entry._id === e.target.value);
                        setAddressId(e.target.value);
                        if (address) setDetails((current) => ({ ...current, ...detailsFromAddress(address) }));
                      }}
                    >
                      {savedAddresses.map((address) => (
                        <option key={address._id} value={address._id}>
                          {[address.firstName, address.addressLine1, address.city].filter(Boolean).join(" · ")}
                        </option>
                      ))}
                    </select>
                    <Image src="/store/checkout/nav-arrow-down.svg" alt="" width={24} height={24} />
                  </span>
                </label>
              )}
              <label className="store-co-field">
                <span>{t("checkout.email")}</span>
                <input
                  type="email"
                  required
                  autoComplete="email"
                  placeholder={t("checkout.emailPlaceholder")}
                  value={details.email}
                  onChange={(e) => updateDetails("email", e.target.value)}
                />
                <small className="store-co-field-hint">{t("checkout.contactHint")}</small>
              </label>

              <hr className="store-co-divider" />

              <div className="store-co-form-row">
                <label className="store-co-field">
                  <span>{t("checkout.fullName")}</span>
                  <input
                    type="text"
                    required
                    autoComplete="name"
                    placeholder={t("checkout.fullNamePlaceholder")}
                    value={details.fullName}
                    onChange={(e) => updateDetails("fullName", e.target.value)}
                  />
                </label>
                <label className="store-co-field">
                  <span>{t("checkout.phoneNumber")}</span>
                  <input
                    type="tel"
                    required
                    autoComplete="tel"
                    placeholder={t("checkout.phonePlaceholder")}
                    value={details.phone}
                    onChange={(e) => updateDetails("phone", e.target.value)}
                  />
                </label>
              </div>

              <label className="store-co-field">
                <span>{t("checkout.streetAddress")}</span>
                <input
                  type="text"
                  required
                  autoComplete="street-address"
                  placeholder={t("checkout.streetPlaceholder")}
                  value={details.street}
                  onChange={(e) => updateDetails("street", e.target.value)}
                />
              </label>

              <div className="store-co-form-row">
                <label className="store-co-field">
                  <span>{t("checkout.government")}</span>
                  <span className="store-co-select">
                    <select
                      required
                      autoComplete="address-level1"
                      value={details.government}
                      onChange={(e) => updateDetails("government", e.target.value)}
                    >
                      <option value="" disabled>
                        {t("checkout.selectGovernment")}
                      </option>
                      {Object.keys(GOVERNMENTS).map((government) => (
                        <option key={government} value={government}>
                          {government}
                        </option>
                      ))}
                    </select>
                    <Image src="/store/checkout/nav-arrow-down.svg" alt="" width={24} height={24} />
                  </span>
                </label>
                <label className="store-co-field">
                  <span>{t("checkout.area")}</span>
                  <span className="store-co-select">
                    <select
                      required
                      disabled={!details.government}
                      autoComplete="address-level2"
                      value={details.area}
                      onChange={(e) => updateDetails("area", e.target.value)}
                    >
                      <option value="" disabled>
                        {t("checkout.selectArea")}
                      </option>
                      {(GOVERNMENTS[details.government] ?? []).map((area) => (
                        <option key={area} value={area}>
                          {area}
                        </option>
                      ))}
                    </select>
                    <Image src="/store/checkout/nav-arrow-down.svg" alt="" width={24} height={24} />
                  </span>
                </label>
              </div>

              <label className="store-co-field">
                <span>{t("checkout.notes")}</span>
                <textarea
                  rows={2}
                  placeholder={t("checkout.notesPlaceholder")}
                  value={details.notes}
                  onChange={(e) => updateDetails("notes", e.target.value)}
                />
              </label>
            </form>

            <div className="store-co-note">
              <Image src="/store/checkout/routing.svg" alt="" width={24} height={24} />
              <div>
                <p className="store-co-note-title">{t("checkout.estimatedDelivery")}</p>
                <p className="store-co-note-text">{t("checkout.estimatedDeliveryNote")}</p>
              </div>
            </div>
          </section>

          {/* ---------- Step 2: Payment (Stripe) ---------- */}
          <section className="store-co-card store-co-section">
            <div className="store-co-section-head">
              <span className="store-co-section-num"><FiCreditCard size={18} aria-hidden="true" /></span>
              <div className="store-co-section-titles">
                <h2>{t("checkout.paymentMethod")}</h2>
                <p>{t("checkout.paymentHint")}</p>
              </div>
            </div>

            {quoteError && (
              <div className="store-co-alert is-error" role="alert">
                <FiAlertCircle size={16} aria-hidden="true" />
                <span>{t("checkout.quoteError")}</span>
                <button
                  type="button"
                  className="store-co-alert-action"
                  onClick={() => setQuoteAttempt((attempt) => attempt + 1)}
                >
                  {t("checkout.retry")}
                </button>
              </div>
            )}

            <div className="store-co-methods" role="radiogroup" aria-label={t("checkout.paymentMethod")}>
              {PAYMENT_OPTIONS.map((option) => {
                const selected = method === option.id;
                const available = methodAvailable(option.id);
                const optionTotal = methodTotal(option.id);
                return (
                  <div
                    key={option.id}
                    className={`store-co-method${selected ? " is-selected" : ""}${
                      selected && option.id === "STRIPE" && sessionActive ? " is-active" : ""
                    }${available ? "" : " is-disabled"}`}
                  >
                    <label className="store-co-method-head">
                      <input
                        type="radio"
                        name="payment-method"
                        value={option.id}
                        checked={selected}
                        aria-describedby={`checkout-payment-${option.id.toLowerCase()}-note`}
                        disabled={paying || preparing || !available}
                        onChange={() => selectMethod(option.id)}
                      />
                      <span className="store-co-method-radio" aria-hidden="true" />
                      <span className="store-co-method-copy">
                        <span className="store-co-method-title">{t(option.title)}</span>
                        <span
                          id={`checkout-payment-${option.id.toLowerCase()}-note`}
                          className="store-co-method-note"
                        >
                          {available
                            ? t(option.note, { amount: formatChargeAmount(optionTotal, chargeCurrency) })
                            : t("checkout.methodUnavailable")}
                        </span>
                      </span>
                      <MethodLogo id={option.id} />
                    </label>

                    {selected && (
                      <div className="store-co-method-body">
                        {heldItems.length > 0 && (
                          <div className="store-co-held" role="status">
                            <p>
                              {t(fromCart ? "checkout.heldItemsNote" : "checkout.heldItemsBuyNow", {
                                count: heldItems.length,
                                method: methodName,
                              })}
                            </p>
                            <ul>
                              {heldItems.map((item) => (
                                <li key={item.id}>
                                  <span className="store-co-held-thumb">
                                    {/* eslint-disable-next-line @next/next/no-img-element -- catalog images are served from the API host */}
                                    <img src={item.image} alt="" className="store-co-thumb-img" />
                                  </span>
                                  {item.name}
                                  {item.size ? ` (${item.size})` : ""}
                                </li>
                              ))}
                            </ul>
                          </div>
                        )}

                        {sessionError && (
                          <p className="store-co-alert is-error" role="alert">
                            <FiAlertCircle size={16} aria-hidden="true" />
                            {sessionError}
                          </p>
                        )}

                        {option.id === "STRIPE" &&
                          (session && sessionActive ? (
                            <Elements
                              key={session.clientSecret}
                              stripe={getStripeClient(session.publishableKey)}
                              options={{
                                clientSecret: session.clientSecret,
                                appearance: STRIPE_APPEARANCE,
                                locale: language === "ar" ? "ar" : "en",
                              }}
                            >
                              <StripePaymentForm
                                session={session}
                                details={details}
                                fromCart={fromCart}
                                paying={paying}
                                onPayingChange={setPaying}
                              />
                            </Elements>
                          ) : (
                            <div className="store-co-stripe-locked">
                              <FiLock size={18} aria-hidden="true" />
                              <p>{t(session ? "checkout.detailsChanged" : "checkout.paymentLocked")}</p>
                              <span className="store-co-stripe-powered">
                                {t("payments.poweredBy")}
                                <Image src="/store/icons/payment-stripe.svg" alt="Stripe" width={44} height={18} />
                              </span>
                              <button
                                type="submit"
                                form={DETAILS_FORM_ID}
                                className="store-co-black-btn"
                                disabled={!canContinue}
                              >
                                {preparing ? (
                                  <>
                                    <span className="store-co-spinner" aria-hidden="true" />
                                    {t("checkout.preparingPayment")}
                                  </>
                                ) : (
                                  t("checkout.continueToPayment")
                                )}
                              </button>
                            </div>
                          ))}

                        {option.id !== "STRIPE" && (
                          <div className="store-co-offline">
                            <p className="store-co-offline-note">
                              {t("checkout.codPayNote", {
                                amount: formatChargeAmount(totals.grandTotal, chargeCurrency),
                              })}
                            </p>
                            <button
                              type="submit"
                              form={DETAILS_FORM_ID}
                              className="store-co-black-btn"
                              disabled={!canContinue}
                            >
                              {preparing ? (
                                <>
                                  <span className="store-co-spinner" aria-hidden="true" />
                                  {t("checkout.placingOrder")}
                                </>
                              ) : t("checkout.placeOrder")}
                            </button>
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </section>
        </div>

        {/* ---------- Order Summary ---------- */}
        <aside id="checkout-summary" tabIndex={-1} className="store-co-card store-co-summary">
          <div className="store-co-summary-top">
            <div className="store-co-summary-head">
              <h2>{t("summary.orderSummary")}</h2>
              <span className="store-co-summary-count">
                {itemCount}
              </span>
              {fromCart && (
                <Link href="/store/cart" className="store-co-summary-edit">
                  {t("checkout.editBag")}
                </Link>
              )}
            </div>
            <hr className="store-co-divider" />

            <div className="store-co-items">
              {items.map((item, index) => {
                if (!isPayable(index, method)) return null;
                const line = shownQuote?.items[index];
                const unitPrice = line && line.productId === item.productId ? line.unitPrice : item.price;
                return (
                  <div className="store-co-item" key={item.id}>
                    <div className="store-co-item-info">
                      <span className="store-co-item-image">
                        {/* eslint-disable-next-line @next/next/no-img-element -- catalog images are served from the API host */}
                        <img src={item.image} alt={item.name} className="store-co-thumb-img" />
                        <span className="store-co-item-badge">{item.quantity}</span>
                      </span>
                      <div className="store-co-item-text">
                        <p className="store-co-item-name">
                          {item.name}
                          {item.size ? ` (${item.size})` : ""}
                        </p>
                        <p className="store-co-item-qty">
                          <span>{item.quantity} ×</span>
                          <Price amount={unitPrice} />
                        </p>
                      </div>
                    </div>
                    <Price amount={unitPrice * item.quantity} />
                  </div>
                );
              })}
            </div>

            <div className="store-co-promo">
              <div className="store-co-promo-title">
                <Image src="/store/checkout/sale.svg" alt="" width={24} height={24} />
                <span>{t("checkout.promoCode")}</span>
              </div>
              <form
                className="store-co-promo-row"
                onSubmit={(e) => {
                  e.preventDefault();
                  applyPromo();
                }}
              >
                <input
                  type="text"
                  placeholder={t("checkout.enterCode")}
                  aria-label={t("checkout.promoCode")}
                  value={promoInput}
                  onChange={(e) => setPromoInput(e.target.value)}
                />
                <button type="submit" className="store-co-black-btn" disabled={paying}>
                  {t("summary.apply")}
                </button>
              </form>
              {(promoStatus === "applied" || promoStatus === "invalid") && (
                <p className={`store-co-promo-msg is-${promoStatus}`} role="status">
                  {t(promoStatus === "applied" ? "checkout.promoApplied" : "checkout.promoInvalid")}
                </p>
              )}
            </div>
          </div>

          <div className={`store-co-totals${quoteLoading ? " is-updating" : ""}`}>
            <div className="store-co-rows">
              <div className="store-co-row">
                <span>{t("summary.subtotal")}</span>
                <Price amount={totals.subtotal} />
              </div>
              {totals.discount > 0 && (
                <div className="store-co-row">
                  <span>{t("checkout.discount")}</span>
                  <Price amount={-totals.discount} />
                </div>
              )}
              <div className="store-co-row">
                <span>{t("summary.shipping")}</span>
                {totals.shipping === 0 ? (
                  <span className="store-co-free">{t("summary.free")}</span>
                ) : (
                  <Price amount={totals.shipping} />
                )}
              </div>
              <div className="store-co-row">
                <span>{t("checkout.tax", { rate: Number((vatRate * 100).toFixed(2)) })}</span>
                <Price amount={totals.tax} />
              </div>
              <div className="store-co-tax-note">
                <div>{t("checkout.taxableAmount")} <Price amount={Math.max(0, totals.subtotal - totals.discount)} /></div>
                <p>{t("checkout.taxBasis")}</p>
              </div>
              {totals.paymentFee > 0 && (
                <div className="store-co-row">
                  <span>{t("checkout.codFee")}</span>
                  <Price amount={totals.paymentFee} />
                </div>
              )}
              <div className="store-co-row is-method">
                <span>{t("checkout.paymentMethodLabel")}</span>
                <span className="store-co-summary-method">
                  <MethodLogo id={method} />
                  {methodName}
                </span>
              </div>
            </div>
            <hr className="store-co-divider" />
            <div className="store-co-row is-total">
              <span>{t("summary.total")}</span>
              <span key={totals.grandTotal.toFixed(2)} className="store-co-total-value">
                <Price amount={totals.grandTotal} size="lg" />
              </span>
            </div>
            {displayCurrency !== chargeCurrency && (
              <p className="store-co-charge-note">
                {t("checkout.chargedIn", {
                  amount: formatChargeAmount(totals.grandTotal, chargeCurrency),
                  currency: chargeCurrency,
                })}
              </p>
            )}

            {method === "STRIPE" && sessionActive ? (
              <button
                type="submit"
                form={PAYMENT_FORM_ID}
                className={`store-co-black-btn is-pay${paying ? " is-processing" : ""}`}
                disabled={paying}
              >
                {paying ? (
                  <>
                    <span className="store-co-spinner" aria-hidden="true" />
                    {t("checkout.processing")}
                  </>
                ) : (
                  <>
                    <FiLock size={16} aria-hidden="true" />
                    {t("checkout.payNow", {
                      amount: formatChargeAmount(totals.grandTotal, chargeCurrency),
                    })}
                  </>
                )}
              </button>
            ) : (
              <button
                type="submit"
                form={DETAILS_FORM_ID}
                className="store-co-black-btn is-pay"
                disabled={!canContinue}
              >
                {preparing ? (
                  <>
                    <span className="store-co-spinner" aria-hidden="true" />
                    {t(method === "STRIPE" ? "checkout.preparingPayment" : "checkout.placingOrder")}
                  </>
                ) : (
                  <>
                    <FiLock size={16} aria-hidden="true" />
                    {method === "STRIPE"
                      ? t("checkout.continueToPayment")
                      : method === "COD"
                        ? t("checkout.placeOrder")
                        : t("checkout.placeOrder")}
                  </>
                )}
              </button>
            )}
            <p className="store-co-secure">
              <FiShield size={14} aria-hidden="true" />
              {t("checkout.secureNote")}
            </p>
            <span className="store-co-stripe-powered">
              {t("payments.poweredBy")}
              <Image src="/store/icons/payment-stripe.svg" alt="Stripe" width={48} height={20} />
            </span>
          </div>
        </aside>
      </div>

      <div className="store-co-assurance">
        <div>
          <span className="store-co-assurance-icon"><FiShield aria-hidden="true" /></span>
          <p>{t("checkout.secureNote")}</p>
        </div>
        <Link href="/store/contact">
          <span className="store-co-assurance-icon"><FiHeadphones aria-hidden="true" /></span>
          {t("checkout.supportLink")}
        </Link>
      </div>
      {showAuthModal && (
        <CheckoutAuthModal
          initialEmail={details.email}
          initialName={details.fullName}
          initialPhone={details.phone}
          onClose={() => setShowAuthModal(false)}
          onAuthenticated={handleAuthenticated}
        />
      )}
    </section>
  );
}
