"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { FiLock, FiX } from "react-icons/fi";
import { useDispatch } from "react-redux";
import { setCustomerSession } from "@/app/redux/slices/storeCustomerSlice";
import type { AppDispatch } from "@/app/redux/store";
import { apiErrorMessage, loginCustomer, registerCustomer, type StoreCustomer } from "../lib/storeApi";
import { getApiBase } from "@/app/website/landingPageTypes";
import { useLocale } from "../locale/LocaleContext";
import "./CheckoutAuthModal.css";

type CustomerSession = { token: string; customer: StoreCustomer };
type Props = {
  initialEmail: string;
  initialName: string;
  initialPhone: string;
  onClose: () => void;
  onAuthenticated: (session: CustomerSession) => void;
};

type GoogleAuthMessage = {
  type: "CUSTOMER_AUTH_SUCCESS" | "CUSTOMER_AUTH_ERROR";
  token?: string;
  customer?: StoreCustomer;
  error?: string;
};

export default function CheckoutAuthModal({
  initialEmail,
  initialName,
  initialPhone,
  onClose,
  onAuthenticated,
}: Props) {
  const dispatch = useDispatch<AppDispatch>();
  const { t } = useLocale();
  const popupRef = useRef<Window | null>(null);
  const channelRef = useRef<BroadcastChannel | null>(null);
  const timeoutRef = useRef<number | null>(null);
  const receiveResultRef = useRef<(message: GoogleAuthMessage) => void>(() => {});
  const onAuthenticatedRef = useRef(onAuthenticated);
  const translateRef = useRef(t);
  const [mode, setMode] = useState<"signin" | "register">("signin");
  const [name, setName] = useState(initialName);
  const [email, setEmail] = useState(initialEmail);
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [phone, setPhone] = useState(initialPhone);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [googleBusy, setGoogleBusy] = useState(false);

  useEffect(() => {
    onAuthenticatedRef.current = onAuthenticated;
    translateRef.current = t;
  }, [onAuthenticated, t]);

  useEffect(() => {
    const receiveResult = (message: GoogleAuthMessage) => {
      channelRef.current?.close();
      channelRef.current = null;
      if (timeoutRef.current !== null) window.clearTimeout(timeoutRef.current);
      timeoutRef.current = null;
      popupRef.current = null;
      setGoogleBusy(false);

      if (message?.type === "CUSTOMER_AUTH_ERROR") {
        setError(message.error || translateRef.current("checkout.authGoogleError"));
        return;
      }
      if (
        message?.type !== "CUSTOMER_AUTH_SUCCESS" ||
        typeof message.token !== "string" ||
        !message.customer?.id ||
        !message.customer.email
      ) {
        setError(translateRef.current("checkout.authGoogleError"));
        return;
      }

      const session = { token: message.token, customer: message.customer };
      dispatch(setCustomerSession(session));
      onAuthenticatedRef.current(session);
    };

    const handleMessage = (event: MessageEvent<GoogleAuthMessage>) => {
      const apiOrigin = new URL(getApiBase() || window.location.origin, window.location.origin).origin;
      if (event.origin === apiOrigin && event.source === popupRef.current) receiveResult(event.data);
    };

    receiveResultRef.current = receiveResult;

    window.addEventListener("message", handleMessage);
    return () => {
      window.removeEventListener("message", handleMessage);
      channelRef.current?.close();
      if (timeoutRef.current !== null) window.clearTimeout(timeoutRef.current);
      popupRef.current?.close();
      popupRef.current = null;
    };
  }, [dispatch]);

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (busy) return;
    setBusy(true);
    setError("");
    try {
      let session: CustomerSession;
      if (mode === "signin") {
        session = await loginCustomer(email.trim(), password);
      } else {
        const [firstName, ...lastNameParts] = name.trim().split(/\s+/);
        session = await registerCustomer({
          firstName,
          lastName: lastNameParts.join(" "),
          email: email.trim(),
          phone: phone.trim(),
          password,
        });
      }
      dispatch(setCustomerSession(session));
      onAuthenticated(session);
    } catch (submitError) {
      setError(apiErrorMessage(submitError));
      setBusy(false);
    }
  };

  const signInWithGoogle = () => {
    if (googleBusy) {
      channelRef.current?.close();
      channelRef.current = null;
      popupRef.current?.close();
      popupRef.current = null;
      if (timeoutRef.current !== null) window.clearTimeout(timeoutRef.current);
      timeoutRef.current = null;
      setGoogleBusy(false);
      return;
    }
    setError("");
    try {
      const channelId = crypto.randomUUID().replace(/-/g, "");
      const channel = new BroadcastChannel(`customer-google-${channelId}`);
      channelRef.current = channel;
      channel.onmessage = (event: MessageEvent<GoogleAuthMessage>) => receiveResultRef.current(event.data);
      const authUrl = `${getApiBase()}/customer/auth/google?channel=${channelId}`;
      const popup = window.open(authUrl, "customer-google-auth", "popup=yes,width=520,height=680");
      if (!popup) {
        channel.close();
        channelRef.current = null;
        setError(t("checkout.authPopupBlocked"));
        return;
      }
      popupRef.current = popup;
      setGoogleBusy(true);
      timeoutRef.current = window.setTimeout(() => {
        channel.close();
        channelRef.current = null;
        popupRef.current = null;
        setGoogleBusy(false);
        setError(t("checkout.authGoogleError"));
      }, 10 * 60 * 1000);
    } catch {
      channelRef.current?.close();
      channelRef.current = null;
      setError(t("checkout.authGoogleError"));
    }
  };

  return (
    <div
      className="store-auth-modal-backdrop"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget && !busy && !googleBusy) onClose();
      }}
    >
      <section
        className="store-auth-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="store-auth-modal-title"
      >
        <button
          type="button"
          className="store-auth-modal-close"
          aria-label={t("checkout.close")}
          onClick={onClose}
          disabled={busy}
        >
          <FiX aria-hidden="true" />
        </button>
        <span className="store-auth-modal-icon"><FiLock aria-hidden="true" /></span>
        <p className="store-auth-modal-eyebrow">{t("checkout.authEyebrow")}</p>
        <h2 id="store-auth-modal-title">
          {mode === "signin" ? t("auth.welcome") : t("auth.createAccount")}
        </h2>
        <p className="store-auth-modal-note">{t("checkout.authNote")}</p>

        <form className="store-auth-modal-form" onSubmit={submit}>
          {mode === "register" && (
            <label>
              <span>{t("checkout.authName")}</span>
              <input
                type="text"
                required
                autoComplete="name"
                value={name}
                onChange={(event) => setName(event.target.value)}
              />
            </label>
          )}
          <label>
            <span>{t("auth.email")}</span>
            <input
              type="email"
              required
              autoComplete="email"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
            />
          </label>
          {mode === "register" && (
            <label>
              <span>{t("auth.phone")}</span>
              <input
                type="tel"
                required
                autoComplete="tel"
                value={phone}
                onChange={(event) => setPhone(event.target.value)}
              />
            </label>
          )}
          <label>
            <span>{t("auth.password")}</span>
            <input
              type={showPassword ? "text" : "password"}
              required
              minLength={mode === "register" ? 8 : 1}
              autoComplete={mode === "register" ? "new-password" : "current-password"}
              value={password}
              onChange={(event) => setPassword(event.target.value)}
            />
            {mode === "register" && <small>{t("auth.passwordHint")}</small>}
          </label>
          <button type="button" className="store-auth-password-toggle" onClick={() => setShowPassword(!showPassword)}>
            {showPassword ? t("checkout.hidePassword") : t("checkout.showPassword")}
          </button>
          {error && <p className="store-auth-modal-error" role="alert">{error}</p>}
          <button type="submit" className="store-auth-modal-submit" disabled={busy || googleBusy}>
            {busy ? t("common.loading") : mode === "signin" ? t("auth.signIn") : t("auth.createAccount")}
          </button>
        </form>

        <div className="store-auth-modal-divider"><span>{t("checkout.authOr")}</span></div>
        <button
          type="button"
          className="store-auth-modal-google"
          onClick={signInWithGoogle}
          disabled={busy}
        >
          <span aria-hidden="true">G</span>
          {googleBusy ? t("checkout.cancelGoogle") : t("checkout.authGoogle")}
        </button>
        <p className="store-auth-modal-switch">
          {mode === "signin" ? t("auth.newHere") : t("auth.haveAccount")}
          <button
            type="button"
            onClick={() => {
              setMode(mode === "signin" ? "register" : "signin");
              setError("");
            }}
            disabled={busy || googleBusy}
          >
            {mode === "signin" ? t("auth.createAccount") : t("auth.signIn")}
          </button>
        </p>
      </section>
    </div>
  );
}
