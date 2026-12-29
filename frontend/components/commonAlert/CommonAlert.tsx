"use client";

import React from "react";
import Alert from "react-bootstrap/Alert";

interface CommonAlertProps {
message?: React.ReactNode;
variant?: "primary" | "secondary" | "success" | "danger" | "warning" | "info" | "light" | "dark";
heading?: string;
dismissible?: boolean;
show?: boolean;
onClose?: () => void;
className?: string;
}

const CommonAlert = ({
message,
variant = "info",
heading,
dismissible = false,
show = true,
onClose,
className = "",
}: CommonAlertProps) => {
if (!show) return null;


return (
    <Alert
        variant={variant}
        dismissible={dismissible}
        onClose={onClose}
        className={`common-alert ${className}`}
    >
        {heading && (
            <Alert.Heading>{heading}</Alert.Heading>
        )}

        {message}
    </Alert>
);


};

export default CommonAlert;