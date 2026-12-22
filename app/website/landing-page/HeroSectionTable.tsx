"use client";

import React, { useEffect, useMemo, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import { Modal, Table } from "react-bootstrap";
import { FiEdit2, FiTrash2 } from "react-icons/fi";
import axios from "axios";

import type { AppDispatch, RootState } from "../../redux/store";
import {
  getHeroEntryImageUrl,
  getPublicData,
} from "../../redux/slices/getPublicSlice";
import type {
  HeroSectionEntry,
  HeroVideo,
} from "../../redux/slices/getPublicSlice";
import CommonButton from "@/components/commonButton/CommonButton";
import {
  HERO_SECTION_API_ENDPOINT,
  getHeroEditTargetId,
  type HeroEditTarget,
} from "./heroSectionShared";

interface HeroSectionTableProps {
  onEdit: (target: HeroEditTarget) => void;
}

const HeroSectionTable = ({ onEdit }: HeroSectionTableProps) => {
  const dispatch = useDispatch<AppDispatch>();
  const token = useSelector((state: RootState) => state.auth?.user?.token);

  const { publicData } = useSelector((state: RootState) => state.publicData);

  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [deleteError, setDeleteError] = useState("");
  // The item awaiting confirmation in the "Are you sure?" modal, if any.
  const [confirmTarget, setConfirmTarget] = useState<HeroEditTarget | null>(
    null,
  );

  useEffect(() => {
    dispatch(getPublicData());
  }, [dispatch]);

  // Mirrors the storefront HeroBanner: a video is a single separate field, while
  // images come from the heroSection array — the two are mutually exclusive.
  const heroVideo: HeroVideo | undefined = useMemo(
    () =>
      publicData
        .map((item) => item.homepage?.heroVideo)
        .find((video) => Boolean(video?.videoUrl)),
    [publicData],
  );

  const heroEntries: HeroSectionEntry[] = useMemo(() => {
    if (heroVideo) return [];

    const entries = publicData
      .map((item) => item.homepage?.heroSection)
      .find((section) => Array.isArray(section) && section.length > 0);

    return entries ?? [];
  }, [publicData, heroVideo]);

  const rowCount = heroVideo ? 1 : heroEntries.length;

  // Opens the "Are you sure?" confirmation modal for the given item.
  const requestDelete = (target: HeroEditTarget) => {
    setDeleteError("");
    setConfirmTarget(target);
  };

  const cancelDelete = () => {
    if (deletingId) return;
    setConfirmTarget(null);
    setDeleteError("");
  };

  const confirmDelete = async () => {
    if (!confirmTarget) return;

    // The hero video is a singleton field, deleted via the base endpoint with
    // no id. Image slide entries are deleted by their own id.
    const isVideoDelete = confirmTarget.kind === "video";
    const id = isVideoDelete ? undefined : getHeroEditTargetId(confirmTarget);

    if (!isVideoDelete && !id) {
      setDeleteError("Cannot delete this item: missing id from the server.");
      setConfirmTarget(null);
      return;
    }

    try {
      setDeletingId(isVideoDelete ? "video" : (id as string));

      const deleteUrl = isVideoDelete
        ? HERO_SECTION_API_ENDPOINT
        : `${HERO_SECTION_API_ENDPOINT}/${id}`;

      await axios.delete(deleteUrl, {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      dispatch(getPublicData());
      setConfirmTarget(null);
    } catch (error: unknown) {
      if (axios.isAxiosError(error)) {
        const message =
          error.response?.data?.message ||
          error.response?.data?.error ||
          error.message;
        setDeleteError(message || "Failed to delete the hero banner item.");
      } else {
        setDeleteError("An unexpected error occurred. Please try again.");
      }
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <div className="app-table-card">
      <div className="app-table-toolbar">
        <span>
          Total: <strong>{rowCount}</strong>
        </span>
      </div>

      <div className="table-responsive">
        <Table hover className="app-table align-middle mb-0">
          <thead>
            <tr>
              <th>Preview</th>
              <th>Heading</th>
              <th>Subheading</th>
              <th>Type</th>
              <th className="text-end">Actions</th>
            </tr>
          </thead>

          <tbody>
            {heroVideo ? (
              <tr key="hero-video">
                <td>
                  <video
                    src={heroVideo.videoUrl}
                    className="hero-table-preview"
                    muted
                  />
                </td>
                <td>{heroVideo.heading || <span className="app-muted">-</span>}</td>
                <td>
                  {heroVideo.subheading || <span className="app-muted">-</span>}
                </td>
                <td>Video</td>
                <td>
                  <div className="role-actions">
                    <CommonButton
                      type="button"
                      className="action-btn edit-btn"
                      title="Edit Hero Video"
                      aria-label="Edit hero video"
                      onClick={() => onEdit({ kind: "video", video: heroVideo })}
                    >
                      <FiEdit2 size={16} />
                    </CommonButton>

                    <CommonButton
                      type="button"
                      className="action-btn delete-btn"
                      title="Delete Hero Video"
                      aria-label="Delete hero video"
                      disabled={deletingId === "video"}
                      onClick={() => requestDelete({ kind: "video", video: heroVideo })}
                    >
                      <FiTrash2 size={16} />
                    </CommonButton>
                  </div>
                </td>
              </tr>
            ) : heroEntries.length > 0 ? (
              heroEntries.map((entry, index) => {
                const imageUrl = getHeroEntryImageUrl(entry);

                return (
                  <tr key={entry._id || index}>
                    <td>
                      {imageUrl ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={imageUrl}
                          alt={entry.heading || "Hero slide"}
                          className="hero-table-preview"
                        />
                      ) : (
                        <span className="app-muted">-</span>
                      )}
                    </td>
                    <td>{entry.heading || <span className="app-muted">-</span>}</td>
                    <td>
                      {entry.subheading || <span className="app-muted">-</span>}
                    </td>
                    <td>Image</td>
                    <td>
                      <div className="role-actions">
                        <CommonButton
                          type="button"
                          className="action-btn edit-btn"
                          title="Edit Hero Slide"
                          aria-label={`Edit ${entry.heading || "hero slide"}`}
                          onClick={() => onEdit({ kind: "image", entry })}
                        >
                          <FiEdit2 size={16} />
                        </CommonButton>

                        <CommonButton
                          type="button"
                          className="action-btn delete-btn"
                          title="Delete Hero Slide"
                          aria-label={`Delete ${entry.heading || "hero slide"}`}
                          disabled={deletingId === entry._id}
                          onClick={() => requestDelete({ kind: "image", entry })}
                        >
                          <FiTrash2 size={16} />
                        </CommonButton>
                      </div>
                    </td>
                  </tr>
                );
              })
            ) : (
              <tr>
                <td colSpan={5} className="app-table-empty">
                  No hero banner content found
                </td>
              </tr>
            )}
          </tbody>
        </Table>
      </div>

      <Modal show={Boolean(confirmTarget)} onHide={cancelDelete} centered>
        <Modal.Header closeButton>
          <Modal.Title>Delete Hero Banner Item</Modal.Title>
        </Modal.Header>

        <Modal.Body>
          <p className="mb-0">
            Are you sure you want to delete this{" "}
            {confirmTarget?.kind === "video" ? "video" : "image"}? This cannot
            be undone.
          </p>

          {deleteError && (
            <div className="app-alert is-error mt-3" role="alert">
              {deleteError}
            </div>
          )}
        </Modal.Body>

        <Modal.Footer>
          <div className="role-modal-actions">
            <CommonButton
              type="button"
              className="role-btn role-btn-close"
              onClick={cancelDelete}
              disabled={Boolean(deletingId)}
            >
              Cancel
            </CommonButton>

            <CommonButton
              type="button"
              className="role-btn role-btn-create delete-btn"
              onClick={confirmDelete}
              disabled={Boolean(deletingId)}
            >
              {deletingId ? "Deleting..." : "Delete"}
            </CommonButton>
          </div>
        </Modal.Footer>
      </Modal>
    </div>
  );
};

export default HeroSectionTable;
