"use client";

import React, { useMemo, useState } from "react";
import { Modal, Spinner } from "react-bootstrap";
import axios from "axios";
import { useDispatch, useSelector } from "react-redux";
import { FiImage, FiUploadCloud } from "react-icons/fi";

import CommonInputField from "@/components/commonInputField/CommonInputField";
import CommonButton from "@/components/commonButton/CommonButton";
import type { AppDispatch, RootState } from "../../redux/store";
import { getPublicData } from "../../redux/slices/getPublicSlice";
import type { LandingPageSection } from "../landingPageSections";
import {
  HERO_SECTION_API_ENDPOINT,
  getHeroEditTargetId,
  type HeroEditTarget,
} from "./heroSectionShared";

import "./heroSectionEditor.css";

const MAX_IMAGE_SIZE = 10 * 1024 * 1024; // 10 MB
const MAX_VIDEO_SIZE = 100 * 1024 * 1024; // 100 MB

// The homepage hero only supports a single video OR up to 6 slider images,
// never both at the same time.
const MAX_IMAGES = 6;
const MAX_VIDEOS = 1;

const IMAGE_TYPES = ["image/jpeg", "image/png"];
const VIDEO_TYPES = ["video/mp4", "video/webm", "video/ogg", "video/quicktime"];

interface HeroSectionModalProps {
  show: boolean;
  onHide: () => void;
  section: LandingPageSection;
  // When provided, the modal edits this existing entry (PUT) instead of
  // creating a new one (POST).
  editTarget?: HeroEditTarget;
}

const HeroSectionModal = ({
  show,
  onHide,
  section,
  editTarget,
}: HeroSectionModalProps) => {
  const token = useSelector((state: RootState) => state.auth?.user?.token);
  const { publicData } = useSelector((state: RootState) => state.publicData);
  const dispatch = useDispatch<AppDispatch>();

  const isEditMode = Boolean(editTarget);

  const [heading, setHeading] = useState("");
  const [subheading, setSubheading] = useState("");

  const [images, setImages] = useState<File[]>([]);
  const [videos, setVideos] = useState<File[]>([]);

  const [errors, setErrors] = useState<Record<string, string>>({});
  const [apiError, setApiError] = useState("");
  const [loading, setLoading] = useState(false);

  // Editing a single existing slide image only ever replaces that one image,
  // not the whole slider — so the cap is tighter than when adding new ones.
  const maxImagesForSession =
    isEditMode && editTarget?.kind === "image" ? 1 : MAX_IMAGES;

  // Already-saved hero content (from the public settings slice), used to block
  // adding images while a video already exists on the server (and vice versa).
  // Enforced in both create and edit mode — images and a video are mutually
  // exclusive on the homepage regardless of whether you're adding a new entry
  // or editing an existing one.
  const existingHeroVideo = useMemo(
    () =>
      publicData
        .map((item) => item.homepage?.heroVideo)
        .find((video) => Boolean(video?.videoUrl)),
    [publicData],
  );

  const existingHeroEntries = useMemo(() => {
    if (existingHeroVideo) return [];

    const entries = publicData
      .map((item) => item.homepage?.heroSection)
      .find((entryList) => Array.isArray(entryList) && entryList.length > 0);

    return entries ?? [];
  }, [publicData, existingHeroVideo]);

  const hasExistingVideo = Boolean(existingHeroVideo);
  const hasExistingImages = existingHeroEntries.length > 0;

  // Images and a video are mutually exclusive, and each has its own cap.
  const imageUploadDisabled =
    videos.length > 0 || images.length >= maxImagesForSession || hasExistingVideo;
  const videoUploadDisabled =
    images.length > 0 || videos.length >= MAX_VIDEOS || hasExistingImages;

  // Seed the form from the entry being edited (or the section config, for a
  // new entry) each time the modal is about to show. This runs from
  // react-bootstrap's onShow event, not a render-phase effect, so it won't
  // trigger cascading renders.
  const handleShow = () => {
    if (editTarget) {
      const sourceHeading =
        editTarget.kind === "image"
          ? editTarget.entry.heading
          : editTarget.video.heading;
      const sourceSubheading =
        editTarget.kind === "image"
          ? editTarget.entry.subheading
          : editTarget.video.subheading;

      setHeading(sourceHeading || "");
      setSubheading(sourceSubheading || "");
    } else {
      setHeading(section.label);
      setSubheading(section.description);
    }

    setImages([]);
    setVideos([]);
    setErrors({});
    setApiError("");
  };

  const validateText = () => {
    const nextErrors: Record<string, string> = {};

    if (!heading.trim()) {
      nextErrors.heading = "Heading is required.";
    } else if (heading.trim().length > 200) {
      nextErrors.heading = "Heading cannot exceed 200 characters.";
    }

    if (!subheading.trim()) {
      nextErrors.subheading = "Subheading is required.";
    } else if (subheading.trim().length > 1000) {
      nextErrors.subheading = "Subheading cannot exceed 1000 characters.";
    }

    if (!token) {
      nextErrors.token = "Your session has expired. Please log in again.";
    }

    // Editing an existing entry can just update the text, without re-uploading media.
    if (!isEditMode && images.length === 0 && videos.length === 0) {
      nextErrors.media = "Upload at least one image or video.";
    }

    return nextErrors;
  };

  const handleImageChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    const selectedFiles = Array.from(event.target.files || []);

    // Block adding images while a video already exists on the server.
    if (hasExistingVideo) {
      setErrors((previous) => ({
        ...previous,
        media:
          "A video is already set for the hero banner. Please delete the video first, then add images.",
      }));
      event.target.value = "";
      return;
    }

    // Images and a video cannot be uploaded together — the hero only ever
    // shows one or the other.
    if (videos.length > 0) {
      setErrors((previous) => ({
        ...previous,
        media:
          "A video is already selected. Remove it before uploading images.",
      }));
      event.target.value = "";
      return;
    }

    const validFiles: File[] = [];
    const fileErrors: string[] = [];

    selectedFiles.forEach((file) => {
      const extension = file.name.split(".").pop()?.toLowerCase();
      const validExtension = ["jpg", "jpeg", "png"].includes(extension || "");
      const validMimeType = IMAGE_TYPES.includes(file.type);

      if (!validExtension || !validMimeType) {
        fileErrors.push(`${file.name}: only JPG, JPEG, and PNG are allowed.`);
      } else if (file.size > MAX_IMAGE_SIZE) {
        fileErrors.push(`${file.name}: image must be 10 MB or smaller.`);
      } else {
        validFiles.push(file);
      }
    });

    setImages((previous) => {
      const combined = [...previous, ...validFiles];
      const unique = new Map<string, File>();

      combined.forEach((file) => {
        unique.set(`${file.name}-${file.size}-${file.lastModified}`, file);
      });

      const uniqueFiles = Array.from(unique.values());

      if (uniqueFiles.length > maxImagesForSession) {
        fileErrors.push(
          `Only ${maxImagesForSession} image${maxImagesForSession > 1 ? "s" : ""} ${
            maxImagesForSession > 1 ? "are" : "is"
          } allowed${maxImagesForSession > 1 ? " for the slider" : ""}. You tried to add ${uniqueFiles.length}; the extra images were not added.`,
        );
      }

      return uniqueFiles.slice(0, maxImagesForSession);
    });

    setErrors((previous) => ({
      ...previous,
      media: fileErrors.join(" ") || "",
    }));

    // Allow selecting the same file again after removing it.
    event.target.value = "";
  };

  const handleVideoChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    const selectedFiles = Array.from(event.target.files || []);

    // Block adding a video while images already exist on the server.
    if (hasExistingImages) {
      setErrors((previous) => ({
        ...previous,
        media:
          "Images are already set for the hero banner slider. Please delete the images first, then add a video.",
      }));
      event.target.value = "";
      return;
    }

    // Images and a video cannot be uploaded together — the hero only ever
    // shows one or the other.
    if (images.length > 0) {
      setErrors((previous) => ({
        ...previous,
        media:
          "Images are already selected. Remove them before uploading a video.",
      }));
      event.target.value = "";
      return;
    }

    // Only one hero video is supported at a time.
    if (videos.length >= MAX_VIDEOS) {
      setErrors((previous) => ({
        ...previous,
        media: "Only one video is allowed. Remove it before uploading a new one.",
      }));
      event.target.value = "";
      return;
    }

    const validFiles: File[] = [];
    const fileErrors: string[] = [];

    selectedFiles.forEach((file) => {
      const extension = file.name.split(".").pop()?.toLowerCase();
      const validExtension = ["mp4", "webm", "ogg", "mov"].includes(
        extension || "",
      );
      const validMimeType = VIDEO_TYPES.includes(file.type);

      if (!validExtension || !validMimeType) {
        fileErrors.push(
          `${file.name}: use MP4, WebM, OGG, or MOV video format.`,
        );
      } else if (file.size > MAX_VIDEO_SIZE) {
        fileErrors.push(`${file.name}: video must be 100 MB or smaller.`);
      } else {
        validFiles.push(file);
      }
    });

    setVideos((previous) => {
      const combined = [...previous, ...validFiles];
      const unique = new Map<string, File>();

      combined.forEach((file) => {
        unique.set(`${file.name}-${file.size}-${file.lastModified}`, file);
      });

      const uniqueFiles = Array.from(unique.values());

      if (uniqueFiles.length > MAX_VIDEOS) {
        fileErrors.push("Only one video is allowed for the hero banner.");
      }

      return uniqueFiles.slice(0, MAX_VIDEOS);
    });

    setErrors((previous) => ({
      ...previous,
      media: fileErrors.join(" ") || "",
    }));

    event.target.value = "";
  };

  const removeImage = (index: number) => {
    setImages((previous) => previous.filter((_, i) => i !== index));
  };

  const removeVideo = (index: number) => {
    setVideos((previous) => previous.filter((_, i) => i !== index));
  };

  const handleClose = () => {
    if (loading) return;
    onHide();
  };

  const handleSave = async () => {
    setApiError("");

    const validationErrors = validateText();
    setErrors(validationErrors);

    if (Object.keys(validationErrors).length > 0) {
      return;
    }

    const editId = editTarget ? getHeroEditTargetId(editTarget) : undefined;

    if (isEditMode && !editId) {
      setApiError("Cannot update this item: missing id from the server.");
      return;
    }

    try {
      setLoading(true);

      const formData = new FormData();

      formData.append("heading", heading.trim());
      formData.append("subheading", subheading.trim());

      images.forEach((file) => {
        formData.append("image", file);
      });

      videos.forEach((file) => {
        formData.append("video", file);
      });

      if (isEditMode) {
        await axios.patch(`${HERO_SECTION_API_ENDPOINT}/${editId}`, formData, {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        });
      } else {
        await axios.post(HERO_SECTION_API_ENDPOINT, formData, {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        });
      }

      // Refresh the public settings slice so the change shows up immediately
      // in the table below and on the storefront.
      dispatch(getPublicData());

      onHide();
    } catch (error: unknown) {
      if (axios.isAxiosError(error)) {
        const status = error.response?.status;
        const message =
          error.response?.data?.message ||
          error.response?.data?.error ||
          error.message;

        if (status === 401 || status === 403) {
          setApiError(
            "Authentication failed or you do not have permission to update this section.",
          );
        } else {
          setApiError(message || "Failed to save the hero section.");
        }
      } else {
        setApiError("An unexpected error occurred. Please try again.");
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <Modal
      show={show}
      onHide={handleClose}
      onShow={handleShow}
      centered
      size="lg"
      backdrop="static"
    >
      <Modal.Header closeButton>
        <Modal.Title>{isEditMode ? "Edit Legacy Hero Media" : "Add Legacy Hero Media"}</Modal.Title>
      </Modal.Header>

      <Modal.Body className="hero-editor-form">
        <div className="hero-editor-field">
          <CommonInputField
            label="Heading *"
            name="heading"
            value={heading}
            onChange={(event: React.ChangeEvent<HTMLInputElement>) => {
              setHeading(event.target.value);
              setErrors((previous) => ({ ...previous, heading: "" }));
            }}
          />
          {errors.heading && <p className="hero-field-error">{errors.heading}</p>}
        </div>

        <div className="hero-editor-field">
          <CommonInputField
            label="Subheading *"
            name="subheading"
            as="textarea"
            rows={4}
            value={subheading}
            onChange={(
              event: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>,
            ) => {
              setSubheading(event.target.value);
              setErrors((previous) => ({ ...previous, subheading: "" }));
            }}
          />
          {errors.subheading && (
            <p className="hero-field-error">{errors.subheading}</p>
          )}
        </div>

        <p className="hero-upload-hint text-black">
          Images: JPG, JPEG, PNG (max 10 MB each, up to {maxImagesForSession}{" "}
          {isEditMode ? "to replace this slide" : "for the slider"}). Videos:
          MP4, WebM, OGG, MOV (max 100 MB, only 1 video). You can upload images
          or a video, not both.
        </p>

        {hasExistingVideo && (
          <div className="app-alert is-error" role="alert">
            A video is already set for the hero banner. Please delete the
            video first, then add images.
          </div>
        )}

        {hasExistingImages && (
          <div className="app-alert is-error" role="alert">
            Images are already set for the hero banner slider. Please delete
            the images first, then add a video.
          </div>
        )}

        <div className="hero-upload-grid">
          <label
            className={`hero-upload-box${imageUploadDisabled ? " is-disabled" : ""}`}
            htmlFor="hero-images"
          >
            <FiImage size={30} />
            <strong>Select Images</strong>
            <span>
              {videos.length > 0
                ? "Remove the video to upload images"
                : `Choose up to ${maxImagesForSession} JPG, JPEG, or PNG files (${images.length}/${maxImagesForSession})`}
            </span>
            <input
              id="hero-images"
              type="file"
              accept=".jpg,.jpeg,.png,image/jpeg,image/png"
              multiple={maxImagesForSession > 1}
              disabled={imageUploadDisabled}
              onChange={handleImageChange}
            />
          </label>

          <label
            className={`hero-upload-box${videoUploadDisabled ? " is-disabled" : ""}`}
            htmlFor="hero-videos"
          >
            <FiUploadCloud size={30} />
            <strong>Select Video</strong>
            <span>
              {images.length > 0
                ? "Remove the images to upload a video"
                : videos.length >= MAX_VIDEOS
                  ? "Only one video is allowed"
                  : "Choose a single MP4, WebM, OGG, or MOV file"}
            </span>
            <input
              id="hero-videos"
              type="file"
              accept=".mp4,.webm,.ogg,.mov,video/mp4,video/webm,video/ogg,video/quicktime"
              disabled={videoUploadDisabled}
              onChange={handleVideoChange}
            />
          </label>
        </div>

        {errors.media && (
          <div className="app-alert is-error mt-2" role="alert">
            {errors.media}
          </div>
        )}

        {images.length > 0 && (
          <div className="hero-media-group">
            <h4 className="text-black">Selected Images ({images.length})</h4>
            <div className="hero-media-grid">
              {images.map((file, index) => (
                <div
                  className="hero-media-card"
                  key={`${file.name}-${file.size}-${file.lastModified}`}
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={URL.createObjectURL(file)} alt={file.name} />
                  <div className="hero-media-info">
                    <span title={file.name}>{file.name}</span>
                    <small>{(file.size / (1024 * 1024)).toFixed(2)} MB</small>
                  </div>
                  <button
                    type="button"
                    className="hero-remove-button"
                    onClick={() => removeImage(index)}
                    aria-label={`Remove ${file.name}`}
                  >
                    ×
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}

        {videos.length > 0 && (
          <div className="hero-media-group">
            <h4 className="text-black">Selected Videos ({videos.length})</h4>
            <div className="hero-media-grid">
              {videos.map((file, index) => (
                <div
                  className="hero-media-card"
                  key={`${file.name}-${file.size}-${file.lastModified}`}
                >
                  <video src={URL.createObjectURL(file)} controls preload="metadata" />
                  <div className="hero-media-info">
                    <span title={file.name}>{file.name}</span>
                    <small>{(file.size / (1024 * 1024)).toFixed(2)} MB</small>
                  </div>
                  <button
                    type="button"
                    className="hero-remove-button"
                    onClick={() => removeVideo(index)}
                    aria-label={`Remove ${file.name}`}
                  >
                    ×
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}

        {apiError && (
          <div className="app-alert is-error mt-3" role="alert">
            {apiError}
          </div>
        )}
      </Modal.Body>

      <Modal.Footer>
        <div className="role-modal-actions">
          <CommonButton
            type="button"
            className="role-btn role-btn-close"
            onClick={handleClose}
            disabled={loading}
          >
            Cancel
          </CommonButton>

          <CommonButton
            type="button"
            className="role-btn role-btn-create"
            onClick={handleSave}
            disabled={loading}
          >
            {loading ? (
              <Spinner size="sm" animation="border" />
            ) : isEditMode ? (
              "Update"
            ) : (
              "Save Changes"
            )}
          </CommonButton>
        </div>
      </Modal.Footer>
    </Modal>
  );
};

export default HeroSectionModal;