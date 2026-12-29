import React from "react";
import Image from "next/image";
import styllumeIcon from "@/app/assets/styllume-icon.png";

interface BrandLogoProps {
    /** "light" for dark backgrounds (sidebar), "dark" for light backgrounds (login card). */
    tone?: "light" | "dark";
    size?: "sm" | "md" | "lg";
    /** Draws the thin frame from the original logo. */
    framed?: boolean;
    className?: string;
}

const BrandLogo = ({
    tone = "dark",
    size = "md",
    framed = false,
    className = "",
}: BrandLogoProps) => (
    <span
        className={`brand-logo is-${tone} is-${size} ${framed ? "is-framed" : ""} ${className}`.trim()}
    >
        <Image src={styllumeIcon} alt="" className="brand-logo-icon" width={405} height={465} priority />
        <span className="brand-logo-wordmark" aria-label="Styllume — Fashion Without Limits">
            <span className="brand-logo-name">Styll<span>ume</span></span>
            <span className="brand-logo-tagline">Fashion Without Limits</span>
        </span>
    </span>
);

export default BrandLogo;
