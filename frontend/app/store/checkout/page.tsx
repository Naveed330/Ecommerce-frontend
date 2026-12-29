"use client";

import { use, useEffect, useMemo, useRef, useState, type FormEvent, type ReactNode } from "react";
import { createPortal } from "react-dom";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useSelector } from "react-redux";
import { Elements, CardNumberElement, CardExpiryElement, CardCvcElement, useElements, useStripe } from "@stripe/react-stripe-js";
import type { StripeElementStyle } from "@stripe/stripe-js";
import Country from "country-state-city/lib/country";
import {
  FiAlertCircle,
  FiCheck,
  FiChevronDown,
  FiMapPin,
  FiArrowLeft,
  FiHeadphones,
  FiLock,
  FiShoppingBag,
  FiX,
} from "react-icons/fi";
import "./Checkout.css";
import { useLocale } from "../locale/LocaleContext";
import type { RootState } from "@/app/redux/store";
import { shippingFor } from "@/app/redux/slices/storeCartSlice";
import { BUY_NOW_CATALOG, PAYMENT_FEES, VAT_RATE, type CheckoutItem } from "./checkoutData";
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

const CARD_FIELD_STYLE: StripeElementStyle = {
  base: {
    color: "#1a1a1a",
    fontFamily: "Inter, system-ui, -apple-system, 'Segoe UI', sans-serif",
    fontSize: "16px",
    "::placeholder": { color: "#8290a0" },
  },
  invalid: { color: "#b42318" },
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
};

const PAYMENT_OPTIONS: PaymentOption[] = [
  { id: "STRIPE", title: "checkout.methodCard" },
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
  country: "",
  city: "",
  notes: "",
};

const countries = Country.getAllCountries().slice().sort((a, b) => a.name.localeCompare(b.name));

// Map saved addresses onto the international checkout fields.
const detailsFromAddress = (address: CustomerAddress) => {
  const country = countries.find((entry) =>
    entry.name.toLowerCase() === address.country?.trim().toLowerCase() ||
    entry.isoCode === address.country?.trim().toUpperCase()
  )?.name ?? "";
  return {
    fullName: [address.firstName, address.lastName].filter(Boolean).join(" "),
    phone: address.phone,
    street: [address.addressLine1, address.addressLine2].filter(Boolean).join(", "),
    country,
    city: address.city || "",
  };
};

type CheckoutDetails = typeof emptyDetails;
type RequiredField = Exclude<keyof CheckoutDetails, "notes">;
const requiredFields: RequiredField[] = ["fullName", "email", "phone", "street", "country", "city"];

function fieldError(field: RequiredField, value: string): TranslationKey | null {
  const trimmed = value.trim();
  if (!trimmed) return "checkout.fieldRequired";
  if (field === "email" && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed)) return "checkout.invalidEmail";
  if (field === "phone" && (!/^[+\d\s().-]+$/.test(trimmed) || trimmed.replace(/\D/g, "").length < 7 || trimmed.replace(/\D/g, "").length > 15)) return "checkout.invalidPhone";
  return null;
}
type ActiveSession = PaymentSession & { signature: string };
type QuoteResult = { key: string; quote: CheckoutQuote | null; error: CheckoutApiError | null };

function PaymentModal({ children, paying, onClose }: {
  children: ReactNode;
  paying: boolean;
  onClose: () => void;
}) {
  const dialog = useRef<HTMLDivElement>(null);
  const { t, dir } = useLocale();
  useEffect(() => {
    const element = dialog.current;
    const previousOverflow = document.body.style.overflow;
    const previousFocus = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    element?.focus();
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = previousOverflow;
      previousFocus?.focus();
    };
  }, []);
  useEffect(() => {
    const handleKey = (event: KeyboardEvent) => {
      if (paying) return;
      if (event.key === "Escape") { event.preventDefault(); onClose(); }
      if (event.key !== "Tab" || !dialog.current) return;
      const focusable = Array.from(dialog.current.querySelectorAll<HTMLElement>(
        'button:not([disabled]), input:not([disabled]), select:not([disabled]), iframe, [tabindex="0"]'
      ));
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (!first) { event.preventDefault(); return; }
      if (event.shiftKey && (document.activeElement === first || document.activeElement === dialog.current)) {
        event.preventDefault(); last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault(); first.focus();
      }
    };
    document.addEventListener("keydown", handleKey);
    return () => document.removeEventListener("keydown", handleKey);
  }, [paying, onClose]);
  if (typeof document === "undefined") return null;
  return createPortal(
    <div className="store-co-payment-overlay" dir={dir} onClick={(event) => {
      if (event.target === event.currentTarget && !paying) onClose();
    }}>
    <div
      ref={dialog}
      className="store-co-payment-dialog"
      role="dialog"
      aria-modal="true"
      tabIndex={-1}
      aria-labelledby="checkout-payment-title"
    >
      <div className="store-co-payment-dialog-content">
        <div className="store-co-payment-dialog-head">
          <h2 id="checkout-payment-title">{t("checkout.addCard")}</h2>
          <button type="button" className="store-co-payment-close" onClick={onClose} disabled={paying} aria-label={t("checkout.close")}>
            <FiX size={22} aria-hidden="true" />
          </button>
        </div>
        {children}
      </div>
    </div>
    </div>,
    document.body,
  );
}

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
  const [billingName, setBillingName] = useState(details.fullName);
  const countryCode = countries.find((country) => country.name === details.country)?.isoCode;
  const [cardComplete, setCardComplete] = useState({ number: false, expiry: false, cvc: false });
  const [cardErrors, setCardErrors] = useState<{ number?: string; expiry?: string; cvc?: string }>({});

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!stripe || !elements || paying) return;
    if (!billingName.trim()) {
      setError(t("checkout.fieldRequired"));
      return;
    }
    const card = elements.getElement(CardNumberElement);
    if (!card || !cardComplete.number || !cardComplete.expiry || !cardComplete.cvc) {
      setError(t("checkout.completeCard"));
      return;
    }

    onPayingChange(true);
    setError(null);

    const resultParams = new URLSearchParams({
      order: session.orderNumber,
      ...(fromCart ? { cart: "1" } : {}),
    });
    const returnUrl = `${window.location.origin}/store/checkout/success?${resultParams}`;

    // Cards complete in place; 3-D Secure and some wallets redirect to return_url instead.
    try {
      const { error: confirmError } = await stripe.confirmCardPayment(session.clientSecret, {
        payment_method: {
          card,
          billing_details: {
            name: billingName.trim(), email: details.email, phone: details.phone,
            ...(countryCode ? { address: { country: countryCode } } : {}),
          },
        },
        return_url: returnUrl,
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
      <label className="store-co-field">
        <span>{t("checkout.fullName")}</span>
        <input
          type="text"
          autoComplete="cc-name"
          required
          maxLength={120}
          value={billingName}
          onChange={(event) => setBillingName(event.target.value)}
          placeholder={t("checkout.fullNamePlaceholder")}
        />
      </label>
      <div className="store-co-card-field" role="group" aria-labelledby="card-number-label">
        <span id="card-number-label">{t("checkout.cardNumber")}</span>
        <div className="store-co-card-input">
          <CardNumberElement options={{ style: CARD_FIELD_STYLE, showIcon: true }}
            onReady={() => setReady(true)}
            onChange={(event) => {
              setCardComplete((current) => ({ ...current, number: event.complete }));
              setCardErrors((current) => ({ ...current, number: event.error?.message }));
            }} />
        </div>
        {cardErrors.number && <small className="store-co-field-error" role="alert">{cardErrors.number}</small>}
      </div>
      <div className="store-co-card-field-row">
        <div className="store-co-card-field" role="group" aria-labelledby="card-expiry-label">
          <span id="card-expiry-label">{t("checkout.expiration")}</span>
          <div className="store-co-card-input">
            <CardExpiryElement options={{ style: CARD_FIELD_STYLE }} onChange={(event) => {
              setCardComplete((current) => ({ ...current, expiry: event.complete }));
              setCardErrors((current) => ({ ...current, expiry: event.error?.message }));
            }} />
          </div>
          {cardErrors.expiry && <small className="store-co-field-error" role="alert">{cardErrors.expiry}</small>}
        </div>
        <div className="store-co-card-field" role="group" aria-labelledby="card-cvc-label">
          <span id="card-cvc-label">{t("checkout.cvc")}</span>
          <div className="store-co-card-input">
            <CardCvcElement options={{ style: CARD_FIELD_STYLE }} onChange={(event) => {
              setCardComplete((current) => ({ ...current, cvc: event.complete }));
              setCardErrors((current) => ({ ...current, cvc: event.error?.message }));
            }} />
          </div>
          {cardErrors.cvc && <small className="store-co-field-error" role="alert">{cardErrors.cvc}</small>}
        </div>
      </div>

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
  const [touched, setTouched] = useState<Partial<Record<RequiredField, boolean>>>({});
  const [submitted, setSubmitted] = useState(false);
  const [cityList, setCityList] = useState<{ country: string; names: string[]; failed: boolean } | null>(null);
  useEffect(() => {
    const country = countries.find((entry) => entry.name === details.country);
    if (!country) return undefined;
    let cancelled = false;
    import("country-state-city/lib/city")
      .then(({ default: City }) => {
        const names = [...new Set((City.getCitiesOfCountry(country.isoCode) ?? []).map((city) => city.name))]
          .sort((a, b) => a.localeCompare(b));
        if (!cancelled) setCityList({ country: country.name, names, failed: false });
      })
      .catch(() => {
        if (!cancelled) setCityList({ country: country.name, names: [], failed: true });
      });
    return () => { cancelled = true; };
  }, [details.country]);
  const currentCities = cityList?.country === details.country ? cityList : null;
  const visibleError = (field: RequiredField) =>
    (submitted || touched[field]) ? fieldError(field, details[field]) : null;
  const validationProps = (field: RequiredField) => ({
    onBlur: () => setTouched((current) => ({ ...current, [field]: true })),
    "aria-invalid": Boolean(visibleError(field)),
    "aria-describedby": visibleError(field) ? `checkout-error-${field}` : undefined,
  });
  const errorMessage = (field: RequiredField) => {
    const error = visibleError(field);
    return error ? <small id={`checkout-error-${field}`} className="store-co-field-error" role="alert">{t(error)}</small> : null;
  };
  const promoCode = "";
  const [quoteAttempt, setQuoteAttempt] = useState(0);
  const [quoteResult, setQuoteResult] = useState<QuoteResult | null>(null);
  const [session, setSession] = useState<ActiveSession | null>(null);
  const [sessionError, setSessionError] = useState<string | null>(null);
  const [preparing, setPreparing] = useState(false);
  const [paying, setPaying] = useState(false);
  const [method] = useState<StorePaymentMethod>("STRIPE");
  const [showPaymentModal, setShowPaymentModal] = useState(false);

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

  // Refresh server pricing when the bag or payment method changes.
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

  const signature = JSON.stringify([lineInputs, promoCode, details]);
  const sessionActive = Boolean(session && session.signature === signature);

  const updateDetails = (field: keyof CheckoutDetails, value: string) =>
    setDetails((current) => ({
      ...current,
      [field]: value,
      ...(field === "country" ? { city: "" } : {}),
    }));

  const shippingAddress = (): ShippingDetails => ({
    fullName: details.fullName.trim(),
    phone: details.phone.trim(),
    street: details.street.trim(),
    country: details.country,
    city: details.city.trim(),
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
        setDetails((current) => ({ ...current, email: email.trim() }));
        setSession({ ...created, signature: JSON.stringify([lineInputs, promoCode, { ...details, email: email.trim() }]) });
        setShowPaymentModal(true);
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
    setSubmitted(true);
    const invalid = requiredFields.find((field) => fieldError(field, details[field]));
    if (invalid) {
      document.getElementById(`checkout-field-${invalid}`)?.focus();
      return;
    }
    if (preparing || !quote || heldItems.length > 0) return;
    if (sessionActive && method === "STRIPE") {
      setShowPaymentModal(true);
      return;
    }
    continueCheckout(customerToken, customer?.email || details.email);
  };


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
  const canContinue = Boolean(quote) && orderItems.length > 0 && heldItems.length === 0 && !preparing && !paying;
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
              noValidate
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
              <div className="store-co-contact-row">
                {([
                  ["fullName", "checkout.fullName", "checkout.fullNamePlaceholder", "text", "name", 120],
                  ["email", "checkout.email", "checkout.emailPlaceholder", "email", "email", 254],
                  ["phone", "checkout.phoneNumber", "checkout.phonePlaceholder", "tel", "tel", 40],
                ] as const).map(([field, label, placeholder, type, autoComplete, maxLength]) => (
                  <label className="store-co-field" key={field}>
                    <span>{t(label)}</span>
                    <input
                      id={"checkout-field-" + field}
                      type={type}
                      required
                      maxLength={maxLength}
                      autoComplete={autoComplete}
                      placeholder={t(placeholder)}
                      value={details[field]}
                      onChange={(e) => updateDetails(field, e.target.value)}
                      {...validationProps(field)}
                    />
                    {errorMessage(field)}
                  </label>
                ))}
              </div>

              <hr className="store-co-divider" />

              <label className="store-co-field">
                <span>{t("checkout.streetAddress")}</span>
                <input
                  id="checkout-field-street"
                  type="text"
                  required
                  maxLength={250}
                  autoComplete="street-address"
                  placeholder={t("checkout.streetPlaceholder")}
                  value={details.street}
                  onChange={(e) => updateDetails("street", e.target.value)}
                  {...validationProps("street")}
                />
                {errorMessage("street")}
              </label>

              <label className="store-co-field">
                <span>{t("checkout.country")}</span>
                <span className="store-co-select">
                  <select
                    id="checkout-field-country"
                    required
                    autoComplete="country-name"
                    value={details.country}
                    onChange={(e) => updateDetails("country", e.target.value)}
                    {...validationProps("country")}
                  >
                    <option value="" disabled>{t("checkout.selectCountry")}</option>
                    {countries.map((country) => (
                      <option key={country.isoCode} value={country.name}>{country.name}</option>
                    ))}
                  </select>
                  <Image src="/store/checkout/nav-arrow-down.svg" alt="" width={24} height={24} />
                </span>
                {errorMessage("country")}
              </label>

              <label className="store-co-field">
                <span>{t("checkout.city")}</span>
                {currentCities && currentCities.names.length === 0 ? (
                  <input
                    id="checkout-field-city"
                    type="text"
                    required
                    maxLength={120}
                    autoComplete="address-level2"
                    placeholder={t("checkout.enterCity")}
                    value={details.city}
                    onChange={(e) => updateDetails("city", e.target.value)}
                    {...validationProps("city")}
                  />
                ) : (
                <span className="store-co-select">
                  <select
                    id="checkout-field-city"
                    required
                    disabled={!details.country || !currentCities || currentCities.names.length === 0}
                    autoComplete="address-level2"
                    value={details.city}
                    onChange={(e) => updateDetails("city", e.target.value)}
                    {...validationProps("city")}
                  >
                    <option value="" disabled>
                      {t(!details.country ? "checkout.selectCity" : !currentCities ? "checkout.loadingCities" : currentCities.names.length ? "checkout.selectCity" : "checkout.noCities")}
                    </option>
                    {currentCities && details.city && !currentCities.names.includes(details.city) && (
                      <option value={details.city}>{details.city}</option>
                    )}
                    {currentCities?.names.map((city) => (
                      <option key={city} value={city}>{city}</option>
                    ))}
                  </select>
                  <Image src="/store/checkout/nav-arrow-down.svg" alt="" width={24} height={24} />
                </span>
                )}
                {errorMessage("city")}
              </label>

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

          </section>

          {/* ---------- Step 2: Payment (Stripe) ---------- */}
          {(quoteError || sessionError || heldItems.length > 0) && (
          <section className="store-co-card store-co-section">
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
                return (
                  <div
                    key={option.id}
                    className={`store-co-method${selected ? " is-selected" : ""}${
                      selected && option.id === "STRIPE" && sessionActive ? " is-active" : ""
                    }${available ? "" : " is-disabled"}`}
                  >
                    {selected && (
                      <div className="store-co-method-body">
                        {heldItems.length > 0 && (
                          <div className="store-co-held" role="status">
                            <p>
                              {quote?.items.some((line) => !line.available)
                                ? t("checkout.stockWarning")
                                : t(fromCart ? "checkout.heldItemsNote" : "checkout.heldItemsBuyNow", {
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
          )}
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
                type="button"
                onClick={() => setShowPaymentModal(true)}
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
                      ? t("checkout.payNow", { amount: formatChargeAmount(totals.grandTotal, chargeCurrency) })
                      : method === "COD"
                        ? t("checkout.placeOrder")
                        : t("checkout.placeOrder")}
                  </>
                )}
              </button>
            )}
          </div>
        </aside>
      </div>

      <div className="store-co-assurance">
        <Link href="/store/contact">
          <span className="store-co-assurance-icon"><FiHeadphones aria-hidden="true" /></span>
          {t("checkout.supportLink")}
        </Link>
      </div>
      {showPaymentModal && session && sessionActive && (
        <PaymentModal paying={paying} onClose={() => setShowPaymentModal(false)}>
          <Elements
            key={session.clientSecret}
            stripe={getStripeClient(session.publishableKey)}
            options={{
              clientSecret: session.clientSecret,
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
        </PaymentModal>
      )}
    </section>
  );
}
