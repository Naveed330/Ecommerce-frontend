import React from "react";
import Image from "next/image";
import stylevoraLogo from "@/app/assets/logo.png";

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
        <Image src={stylevoraLogo} alt="StyleVora – Fashion Without Limits" className="brand-logo-image"
            sizes="(max-width: 600px) 140px, 240px" priority />
    </span>
);

export default BrandLogo;
