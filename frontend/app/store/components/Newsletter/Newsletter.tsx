"use client";

import { useState, type FormEvent } from "react";
import axios from "axios";
import { FiCheck, FiMail, FiSend } from "react-icons/fi";
import { useLocale } from "@/app/store/locale/LocaleContext";
import { getApiBase } from "@/app/website/landingPageTypes";
import "./Newsletter.css";

const Newsletter = ({ title, copy }: { title?: string; copy?: string }) => {
  const { t } = useLocale();
  const [email, setEmail] = useState("");
  const [subscribed, setSubscribed] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const value = email.trim();
    if (!value || submitting) return;
    setSubmitting(true);
    setError("");
    try {
      await axios.post(`${getApiBase()}/newsletter/subscribe`, { email: value, source: "landing-page" });
      setSubscribed(true);
    } catch (err) {
      const message = axios.isAxiosError(err) ? err.response?.data?.message : undefined;
      setError(typeof message === "string" && message ? message : "Something went wrong. Please try again.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <section className="store-section store-newsletter">
      <div className="store-newsletter-inner">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img className="store-newsletter-bottle is-left" src="/store/images/new-arrival-bottle.png" alt="" aria-hidden="true" />
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img className="store-newsletter-bottle is-right" src="/store/images/promo-bakhoor-jar.png" alt="" aria-hidden="true" />

        <span className="store-newsletter-icon" aria-hidden="true">
          <FiMail size={22} />
        </span>
        <h2 className="store-newsletter-title">{title || t("newsletter.title")}</h2>
        <p className="store-newsletter-copy">{copy || t("newsletter.copy")}</p>

        {subscribed ? (
          <p className="store-newsletter-success" role="status">
            <span>
              <FiCheck size={16} aria-hidden="true" />
            </span>
            {t("newsletter.success")}
          </p>
        ) : (
          <form className="store-newsletter-form" onSubmit={submit}>
            <input
              type="email"
              required
              autoComplete="email"
              placeholder={t("newsletter.placeholder")}
              aria-label={t("newsletter.placeholder")}
              value={email}
              onChange={(event) => setEmail(event.target.value)}
            />
            <button type="submit" className="store-solid-btn" disabled={submitting}>
              {t("newsletter.button")}
              <FiSend size={15} aria-hidden="true" />
            </button>
          </form>
        )}
        {error && !subscribed && (
          <p className="store-newsletter-error" role="alert">
            {error}
          </p>
        )}
      </div>
    </section>
  );
};

export default Newsletter;
