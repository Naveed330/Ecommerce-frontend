"use client";

import { useLocale } from "@/app/store/locale/LocaleContext";
import "./FeatureStrip.css";

const DEFAULT_FEATURE_KEYS = [
  "feature.freeDelivery",
  "feature.selfService",
  "feature.genuine",
  "feature.securePayment",
  "feature.authentic",
] as const;

interface FeatureStripProps {
  features?: string[];
}

const FeatureStrip = ({ features }: FeatureStripProps) => {
  const { t } = useLocale();
  // Custom CMS-provided features (if any) are shown as-is; otherwise fall back to translated defaults.
  const labels = features?.length ? features : DEFAULT_FEATURE_KEYS.map((key) => t(key));

  return (
    <div className="store-feature-strip">
      <div className="store-feature-track">
        {labels.map((label, index) => (
          <span
            key={`${label}-${index}`}
            className="store-feature-item"
            style={{ "--feature-index": index } as React.CSSProperties}
          >
            <span className="store-feature-dot" aria-hidden="true" />
            {label}
          </span>
        ))}
        {/* Duplicate set so the mobile marquee can loop seamlessly. */}
        {labels.map((label, index) => (
          <span
            key={`clone-${label}-${index}`}
            className="store-feature-item is-clone"
            aria-hidden="true"
          >
            <span className="store-feature-dot" />
            {label}
          </span>
        ))}
      </div>
    </div>
  );
};

export default FeatureStrip;
