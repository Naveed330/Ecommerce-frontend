"use client";

import React, { useId } from "react";
import Form from "react-bootstrap/Form";
import "./InputStyle.css";

interface CommonInputFieldProps
    extends React.ComponentProps<typeof Form.Control> {
    label?: string;
    error?: string;
    helpText?: string;
    wrapperClassName?: string;
}

const CommonInputField: React.FC<CommonInputFieldProps> = ({
    label,
    error,
    helpText,
    wrapperClassName = "",
    className = "",
    id,
    "aria-describedby": ariaDescribedBy,
    ...props
}) => {
    const generatedId = useId();
    const inputId = id || props.name || generatedId;

    const errorId = `${inputId}-error`;
    const helpId = `${inputId}-help`;

    const describedBy = [
        ariaDescribedBy,
        error ? errorId : null,
        !error && helpText ? helpId : null,
    ]
        .filter(Boolean)
        .join(" ") || undefined;

    return (
        <Form.Group
            className={`common-input-wrapper ${wrapperClassName}`.trim()}
            controlId={inputId}
        >
            {label && (
                <Form.Label className="common-input-label">
                    {label}
                    {props.required && (
                        <span className="required-star" aria-hidden="true">*</span>
                    )}
                </Form.Label>
            )}

            {/* id comes from the Form.Group controlId; passing it here too makes react-bootstrap warn. */}
            <Form.Control
                {...props}
                className={`common-input ${className}`.trim()}
                isInvalid={!!error}
                aria-invalid={error ? true : undefined}
                aria-describedby={describedBy}
            />

            {error && (
                <Form.Control.Feedback type="invalid" id={errorId}>
                    {error}
                </Form.Control.Feedback>
            )}

            {!error && helpText && (
                <Form.Text id={helpId} className="input-help-text">
                    {helpText}
                </Form.Text>
            )}
        </Form.Group>
    );
};

export default CommonInputField;    