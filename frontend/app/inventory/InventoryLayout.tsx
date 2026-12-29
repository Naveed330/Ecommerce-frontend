"use client";

import React from "react";
import Link from "next/link";
import { Col, Container, Row } from "react-bootstrap";

import Sidebar from "@/components/sidebar/Sidebar";
import { findInventorySection } from "./inventoryNav";
import "../roles/userRolesStyle.css";

interface InventoryLayoutProps {
  active: string;
  title: string;
  description: string;
  icon?: React.ReactNode;
  emptyTitle?: string;
  emptyText?: string;
  actions?: React.ReactNode;
  /** Page content; when omitted a "not connected yet" placeholder is shown. */
  children?: React.ReactNode;
}

const InventoryLayout = ({
  active,
  title,
  description,
  icon,
  emptyTitle,
  emptyText,
  actions,
  children,
}: InventoryLayoutProps) => {
  const section = findInventorySection(active);
  const siblings = section?.links ?? [];

  return (
    <Container fluid className="p-0">
      <Row className="g-0">
        <Col md={2} lg={2} className="p-0">
          <Sidebar />
        </Col>

        <Col md={10} lg={10} className="p-0">
          <div className="user-roles-content">
            <div className="page-header">
              <div className="page-header-content">
                <span className="page-header-eyebrow">
                  Inventory
                  {section && section.label !== title && ` / ${section.label}`}
                </span>
                <h1>{title}</h1>
                <p>{description}</p>
              </div>
              {actions}
            </div>

            {siblings.length > 1 && (
              <nav className="app-tabs" aria-label={`${section?.label} pages`}>
                {siblings?.map((link) => (
                  <Link
                    key={link.href}
                    href={link.href}
                    className={`app-tab ${link.href === active ? "is-active" : ""}`}
                    aria-current={link.href === active ? "page" : undefined}
                  >
                    {link.label}
                  </Link>
                ))}
              </nav>
            )}

            {children ?? (
              <div className="app-card">
                <div className="app-empty-state">
                  <span className="app-icon-tile">{icon}</span>
                  <h3>{emptyTitle}</h3>
                  <p>{emptyText}</p>
                </div>
              </div>
            )}
          </div>
        </Col>
      </Row>
    </Container>
  );
};

export default InventoryLayout;