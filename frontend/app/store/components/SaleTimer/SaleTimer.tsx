"use client";

import { useEffect, useState } from "react";
import { FiClock } from "react-icons/fi";
import { useLocale } from "@/app/store/locale/LocaleContext";
import "./SaleTimer.css";

export default function SaleTimer({ endsAt, startsAt, nextOffer = false }: { endsAt: string; startsAt?: string | null; nextOffer?: boolean }) {
  const { t, language } = useLocale();
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, []);
  const remaining = Math.ceil((Date.parse(endsAt) - now) / 1000);
  if (!Number.isFinite(remaining) || remaining <= 0) return null;
  const days = Math.floor(remaining / 86400);
  const hours = Math.floor(remaining % 86400 / 3600);
  const minutes = Math.floor(remaining % 3600 / 60);
  const seconds = remaining % 60;
  const clock = [hours, minutes, seconds].map((value) => String(value).padStart(2, "0")).join(":");
  return (
    <span className="store-sale-timer" role="timer" aria-live="off">
      <FiClock aria-hidden="true" />
      <span>{nextOffer ? t("deal.nextEnds") : t("deal.endsIn")}</span>
      <strong dir="ltr">{days > 0 ? `${days} ${t("deal.days")} ` : ""}{clock}</strong>
      {startsAt && Number.isFinite(Date.parse(startsAt)) && (
        <small className="store-sale-start">{t("deal.started")} {new Intl.DateTimeFormat(language === "ar" ? "ar-AE" : "en-GB", {
          dateStyle: "medium", timeStyle: "short",
        }).format(new Date(startsAt))}</small>
      )}
    </span>
  );
}
