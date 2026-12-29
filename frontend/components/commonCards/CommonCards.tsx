"use client";

import React, { ReactNode } from "react";
import { Card } from "react-bootstrap";
import "./cardStyle.css";

export interface CommonCardProps {
    children?: ReactNode;

    title?: string;
    subtitle?: string;

    image?: string;
    imageAlt?: string;

    footer?: ReactNode;

    className?: string;
    bodyClassName?: string;
    headerClassName?: string;
    footerClassName?: string;

    style?: React.CSSProperties;

    onClick?: () => void;

    hoverable?: boolean;
}

const CommonCards: React.FC<CommonCardProps> = ({
    children,
    title,
    subtitle,
    image,
    imageAlt = "Card image",

    footer,

    className = "",
    bodyClassName = "",
    headerClassName = "",
    footerClassName = "",

    style,

    onClick,

    hoverable = false,
}) => {
    const cardClassName = [
        "common-card",
        hoverable ? "common-card-hoverable" : "",
        onClick ? "common-card-clickable" : "",
        className,
    ]
        .filter(Boolean)
        .join(" ");

    return (
        <Card
            className={cardClassName}
            style={style}
            onClick={onClick}
        >
            {image && (
                <Card.Img
                    variant="top"
                    src={image}
                    alt={imageAlt}
                    className="common-card-image"
                />
            )}

            {(title || subtitle) && (
                <Card.Header className={headerClassName}>
                    {title && (
                        <Card.Title className="common-card-title">
                            {title}
                        </Card.Title>
                    )}

                    {subtitle && (
                        <Card.Subtitle className="common-card-subtitle">
                            {subtitle}
                        </Card.Subtitle>
                    )}
                </Card.Header>
            )}

            {children && (
                <Card.Body className={bodyClassName}>
                    {children}
                </Card.Body>
            )}

            {footer && (
                <Card.Footer className={footerClassName}>
                    {footer}
                </Card.Footer>
            )}
        </Card>
    );
};

export default CommonCards;
