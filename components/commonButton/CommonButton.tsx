
"use client";

import React from "react";
import "./buttonStyle.css";

type ButtonVariant =
    | "primary"
    | "secondary"
    | "outline"
    | "danger"
    | "success"
    | "light"
    | "dark";

type ButtonSize = "small" | "medium" | "large";

interface CommonButtonProps
    extends React.ButtonHTMLAttributes<HTMLButtonElement> {
    children: React.ReactNode;
    variant?: ButtonVariant;
    size?: ButtonSize;
    loading?: boolean;
    fullWidth?: boolean;
    leftIcon?: React.ReactNode;
    rightIcon?: React.ReactNode;
    className?: string;
}

const CommonButton: React.FC<CommonButtonProps> = ({
    children,
    variant = "primary",
    size = "medium",
    loading = false,
    fullWidth = false,
    leftIcon,
    rightIcon,
    className = "",
    disabled,
    ...props
}) => {
    const buttonClasses = [
        "common-button",
        `common-button-${variant}`,
        `common-button-${size}`,
        fullWidth ? "common-button-full" : "",
        loading ? "common-button-loading" : "",
        className,
    ]
        .filter(Boolean)
        .join(" ");

    return (
        <button
            type="button"
            className={buttonClasses}
            disabled={disabled || loading}
            aria-busy={loading}
            {...props}
        >
            {loading ? (
                <>
                    <span className="common-button-spinner" />
                    <span>Loading...</span>
                </>
            ) : (
                <>
                    {leftIcon && (
                        <span className="common-button-icon">
                            {leftIcon}
                        </span>
                    )}

                    <span>{children}</span>

                    {rightIcon && (
                        <span className="common-button-icon">
                            {rightIcon}
                        </span>
                    )}
                </>
            )}
        </button>
    );
};

export default CommonButton;

