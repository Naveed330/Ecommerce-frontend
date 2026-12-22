"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { Col, Container, Row } from "react-bootstrap";
import { FiArrowLeft, FiPlus } from "react-icons/fi";

import Sidebar from "@/components/sidebar/Sidebar";
import CommonButton from "@/components/commonButton/CommonButton";

import "../../../roles/userRolesStyle.css";
import "../../website-cms.css";
import { getLandingPageSection } from "../../landingPageSections";

import "../heroSectionEditor.css";
import HeroManager from "../HeroManager";
import HeroSectionModal from "../HeroSectionModal";
import HeroSectionTable from "../HeroSectionTable";
import type { HeroEditTarget } from "../heroSectionShared";

const LandingPageSectionEditor = () => {
  const params = useParams<{ slug: string }>();
  const slug = typeof params?.slug === "string" ? params.slug : "";
  const section = getLandingPageSection(slug);

  const [openHeroModal, setOpenHeroModal] = useState(false);
  const [editTarget, setEditTarget] = useState<HeroEditTarget | undefined>(
    undefined,
  );

  const handleOpenAdd = () => {
    setEditTarget(undefined);
    setOpenHeroModal(true);
  };

  const handleOpenEdit = (target: HeroEditTarget) => {
    setEditTarget(target);
    setOpenHeroModal(true);
  };

  const handleCloseModal = () => {
    setOpenHeroModal(false);
    setEditTarget(undefined);
  };

  return (
    <div>
      <Container fluid className="p-0">
        <Row className="g-0">
          <Col md={2} lg={2} className="p-0">
            <Sidebar />
          </Col>

          <Col md={10} lg={10} className="p-0">
            <div className="user-roles-content mt-3 hero-editor-page">
              <Link href="/website/landing-page" className="cms-back-link">
                <FiArrowLeft size={14} /> Back to Landing Page
              </Link>

              {section ? (
                <>
                  <div className="page-header">
                    <div className="page-header-content">
                      <h1>Hero Banner</h1>
                      <p>
                        The first thing shoppers see on the home page: rotating main slides with optional
                        side cards. Schedule campaigns, add phone-friendly images and preview before publishing.
                      </p>
                    </div>
                  </div>

                  <HeroManager />

                  <details className="hero-card hero-legacy">
                    <summary>
                      <strong>Legacy hero images &amp; video</strong>
                      <span className="app-muted small">
                        Older site-settings media. Only used when no hero banner is published.
                      </span>
                    </summary>
                    <div className="page-header hero-legacy-header">
                      <div className="page-header-content">
                        <p>These settings do not change the hero banner above.</p>
                      </div>
                      <CommonButton
                        type="button"
                        className="Common_add_button"
                        onClick={handleOpenAdd}
                        leftIcon={<FiPlus size={16} />}
                      >
                        Add legacy media
                      </CommonButton>
                    </div>

                    <HeroSectionTable onEdit={handleOpenEdit} />
                  </details>

                  <HeroSectionModal
                    show={openHeroModal}
                    onHide={handleCloseModal}
                    section={section}
                    editTarget={editTarget}
                  />
                </>
              ) : (
                <div className="cms-not-found">
                  <h2>Section not found</h2>
                  <p>
                    The landing page section &quot;{slug}&quot; doesn&apos;t
                    exist.
                  </p>
                </div>
              )}
            </div>
          </Col>
        </Row>
      </Container>
    </div>
  );
};

export default LandingPageSectionEditor;
