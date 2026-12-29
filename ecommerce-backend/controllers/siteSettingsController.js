const WebsiteSettings = require("../models/WebsiteSettings");
const { uploadFile, deleteFile } = require("../services/fileUploadService");

const HOMEPAGE_ITEM_CONFIG = {
  "hero-sections": {
    field: "heroSection",
    fileField: "image",
    urlField: "imageUrl",
    keyField: "imageKey",
    folder: "site-settings/homepage/hero",
    textFields: ["heading", "subheading"],
  },
  "tagline-items": {
    field: "taglineItems",
    fileField: "icon",
    urlField: "icon",
    keyField: "iconKey",
    folder: "site-settings/homepage/tagline-icons",
    textFields: ["text"],
  },
  "top-banners": {
    field: "topBanners",
    fileField: "image",
    urlField: "imageUrl",
    keyField: "imageKey",
    folder: "site-settings/homepage/top-banners",
    textFields: ["alt"],
  },
};

const ALLOWED_HERO_VIDEO_TYPES = new Set([
  "video/mp4",
  "video/webm",
  "video/ogg",
  "video/quicktime",
]);

const DEFAULT_THEME = {
  mode: "light",
  primaryColor: "#1f2937",
  secondaryColor: "#f59e0b",
  accentColor: "#22c55e",
  backgroundColor: "#ffffff",
  surfaceColor: "#f8fafc",
  textColor: "#0f172a",
  mutedTextColor: "#475569",
};

const DEFAULT_HEADER = {
  enabled: true,
  showSearch: true,
  showCart: true,
  announcementBar: "",
  menuItems: [],
};

const DEFAULT_FOOTER = {
  showNewsletter: true,
  columns: [],
};

const DEFAULT_CONTACT = {
  email: "",
  phone: "",
  address: "",
  city: "",
  country: "",
  timezone: "UTC",
};

const DEFAULT_SOCIAL_LINKS = {
  facebook: "",
  instagram: "",
  x: "",
  linkedin: "",
  youtube: "",
  tiktok: "",
};

const DEFAULT_SEO = {
  metaTitle: "",
  metaDescription: "",
  keywords: [],
};

const DEFAULT_HOMEPAGE = {
  topNavBarText: "",
  heroSection: [],
  heroVideo: null,
  taglineItems: [],
  topBanners: [],
  discountBanner: {
    imageUrl: null,
    heading: "",
    subheading: "",
  },
};

const DEFAULT_SETTINGS = {
  key: "default",
  companyName: "My Store",
  tagline: "Modern commerce for every day",
  legalName: "",
  description: "",
  logoUrl: null,
  faviconUrl: null,
  theme: DEFAULT_THEME,
  header: DEFAULT_HEADER,
  footer: DEFAULT_FOOTER,
  contact: DEFAULT_CONTACT,
  socialLinks: DEFAULT_SOCIAL_LINKS,
  seo: DEFAULT_SEO,
  homepage: DEFAULT_HOMEPAGE,
  status: "ACTIVE",
};

function asPlainObject(value, fallback = {}) {
  if (value === undefined || value === null || value === "") {
    return fallback;
  }

  if (typeof value === "string") {
    try {
      const parsed = JSON.parse(value);
      return parsed && typeof parsed === "object" ? parsed : fallback;
    } catch (_error) {
      return fallback;
    }
  }

  return typeof value === "object" ? value : fallback;
}

function normalizeStringArray(value) {
  if (Array.isArray(value)) {
    return value
      .filter((item) =>
        typeof item === "string" ? item.trim() : String(item || "").trim(),
      )
      .map((item) => String(item).trim());
  }

  if (typeof value === "string") {
    try {
      const parsed = JSON.parse(value);
      if (Array.isArray(parsed)) {
        return parsed.map((item) => String(item).trim()).filter(Boolean);
      }
    } catch (_error) {
      return value
        .split(",")
        .map((item) => item.trim())
        .filter(Boolean);
    }
  }

  return [];
}

function mergeWithDefaults(base, fallback) {
  if (!base || typeof base !== "object") {
    return fallback;
  }

  return {
    ...fallback,
    ...base,
  };
}

function sanitizeText(value, fallback = "") {
  if (value === undefined || value === null) {
    return fallback;
  }

  if (typeof value === "string") {
    return value.trim();
  }

  return String(value).trim();
}

function reconcileHomepageItems(
  items,
  currentItems,
  fields,
  identityFields,
  assetUrlField,
  assetKeyField,
) {
  const matchedItems = new Set();

  return items.map((item) => {
    const requestedId = sanitizeText(item?._id, "");
    let currentItem = requestedId
      ? currentItems.find(
          (candidate) =>
            String(candidate?._id || "") === requestedId &&
            !matchedItems.has(candidate),
        )
      : null;

    if (!currentItem) {
      currentItem =
        currentItems.find(
          (candidate) =>
            !matchedItems.has(candidate) &&
            identityFields.some((field) => {
              const value = sanitizeText(item?.[field], "");
              return value && value === sanitizeText(candidate?.[field], "");
            }),
        ) || null;
    }

    if (currentItem) matchedItems.add(currentItem);

    const normalizedItem = {};
    if (currentItem?._id) normalizedItem._id = currentItem._id;

    fields.forEach((field) => {
      const value = Object.prototype.hasOwnProperty.call(item || {}, field)
        ? sanitizeText(item[field], "")
        : sanitizeText(currentItem?.[field], "");
      normalizedItem[field] =
        field === assetUrlField && field.endsWith("Url") && !value
          ? null
          : value;
    });

    const hasSameAsset =
      currentItem &&
      normalizedItem[assetUrlField] === (currentItem[assetUrlField] || null);
    normalizedItem[assetKeyField] = hasSameAsset
      ? currentItem[assetKeyField] || null
      : null;

    return normalizedItem;
  });
}

function getHomepageAssetKeys(homepage) {
  return [
    ...(homepage?.heroSection || []).map((item) => item?.imageKey),
    homepage?.heroVideo?.videoKey,
    ...(homepage?.taglineItems || []).map((item) => item?.iconKey),
    ...(homepage?.topBanners || []).map((item) => item?.imageKey),
    homepage?.discountBanner?.imageKey,
  ].filter(Boolean);
}

function hasMissingHomepageItemIds(homepage) {
  return ["heroSection", "taglineItems", "topBanners"].some((field) =>
    (homepage?.[field] || []).some((item) => !item?._id),
  );
}

async function getSettingsWithHomepageItemIds() {
  const settingsData = await WebsiteSettings.findOne({ key: "default" }).lean();
  if (!settingsData || !hasMissingHomepageItemIds(settingsData.homepage)) {
    return settingsData;
  }

  const settings = await WebsiteSettings.findOne({ key: "default" }).select(
    "+logoKey +faviconKey +homepage.heroSection.imageKey +homepage.heroVideo.videoKey +homepage.discountBanner.imageKey +homepage.topBanners.imageKey +homepage.taglineItems.iconKey",
  );
  settings.markModified("homepage");
  await settings.save();
  return WebsiteSettings.findOne({ key: "default" }).lean();
}

async function findOrCreateWebsiteSettings() {
  return WebsiteSettings.findOneAndUpdate(
    { key: "default" },
    { $setOnInsert: { key: "default" } },
    { upsert: true, returnDocument: "after", setDefaultsOnInsert: true },
  ).select(
    "+homepage.heroSection.imageKey +homepage.heroVideo.videoKey +homepage.topBanners.imageKey +homepage.taglineItems.iconKey",
  );
}

function validateHeroVideoFile(file, res) {
  if (!file) {
    res
      .status(400)
      .json({ message: "A video file is required in the video field" });
    return false;
  }
  if (!ALLOWED_HERO_VIDEO_TYPES.has(file.mimetype)) {
    res.status(400).json({
      message: "Hero video must be MP4, WebM, Ogg, or QuickTime format",
    });
    return false;
  }
  return true;
}

async function createHomepageHeroVideo(req, res) {
  let uploadedVideo = null;

  try {
    if (!validateHeroVideoFile(req.file, res)) return undefined;

    const settings = await findOrCreateWebsiteSettings();
    if (settings.homepage.heroVideo?.videoUrl) {
      return res.status(409).json({
        message:
          "A homepage hero video already exists; use PATCH to replace it",
        heroVideo: {
          videoUrl: settings.homepage.heroVideo.videoUrl,
          contentType: settings.homepage.heroVideo.contentType || null,
        },
      });
    }

    uploadedVideo = await uploadFile(
      req.file,
      "site-settings/homepage/hero-video",
    );
    settings.homepage.heroVideo = {
      videoUrl: uploadedVideo.url,
      videoKey: uploadedVideo.key,
      contentType: uploadedVideo.contentType,
    };
    await settings.save();

    return res.status(201).json({
      message: "Homepage hero video created successfully",
      heroVideo: {
        videoUrl: settings.homepage.heroVideo.videoUrl,
        contentType: settings.homepage.heroVideo.contentType,
      },
    });
  } catch (error) {
    console.error("Create homepage hero video error:", error);
    if (uploadedVideo?.key) {
      await deleteFile(uploadedVideo.key).catch((cleanupError) => {
        console.error("Failed to clean up uploaded hero video:", cleanupError);
      });
    }
    return res.status(500).json({ message: "Internal server error" });
  }
}

async function updateHomepageHeroVideo(req, res) {
  let uploadedVideo = null;

  try {
    if (!validateHeroVideoFile(req.file, res)) return undefined;

    const settings = await WebsiteSettings.findOne({ key: "default" }).select(
      "+homepage.heroVideo.videoKey",
    );
    if (!settings?.homepage?.heroVideo?.videoUrl) {
      return res.status(404).json({
        message: "Homepage hero video not found; use POST to create it",
      });
    }

    uploadedVideo = await uploadFile(
      req.file,
      "site-settings/homepage/hero-video",
    );
    const previousVideoKey = settings.homepage.heroVideo.videoKey;
    settings.homepage.heroVideo = {
      videoUrl: uploadedVideo.url,
      videoKey: uploadedVideo.key,
      contentType: uploadedVideo.contentType,
    };
    await settings.save();

    if (previousVideoKey) {
      await deleteFile(previousVideoKey).catch((error) => {
        console.error("Failed to delete replaced homepage hero video:", error);
      });
    }

    return res.status(200).json({
      message: "Homepage hero video updated successfully",
      heroVideo: {
        videoUrl: settings.homepage.heroVideo.videoUrl,
        contentType: settings.homepage.heroVideo.contentType,
      },
    });
  } catch (error) {
    console.error("Update homepage hero video error:", error);
    if (uploadedVideo?.key) {
      await deleteFile(uploadedVideo.key).catch((cleanupError) => {
        console.error("Failed to clean up uploaded hero video:", cleanupError);
      });
    }
    return res.status(500).json({ message: "Internal server error" });
  }
}

async function deleteHomepageHeroVideo(_req, res) {
  try {
    const settings = await WebsiteSettings.findOne({ key: "default" }).select(
      "+homepage.heroVideo.videoKey",
    );
    if (!settings?.homepage?.heroVideo?.videoUrl) {
      return res.status(404).json({ message: "Homepage hero video not found" });
    }

    const videoKey = settings.homepage.heroVideo.videoKey;
    settings.homepage.heroVideo = null;
    await settings.save();

    if (videoKey) {
      await deleteFile(videoKey).catch((error) => {
        console.error("Failed to delete removed homepage hero video:", error);
      });
    }

    return res
      .status(200)
      .json({ message: "Homepage hero video deleted successfully" });
  } catch (error) {
    console.error("Delete homepage hero video error:", error);
    return res.status(500).json({ message: "Internal server error" });
  }
}

function getHomepageItem(settings, field, itemId) {
  return settings.homepage[field].id(itemId);
}

function buildHomepageItemResponse(item, config) {
  const response = { _id: String(item._id) };
  config.textFields.forEach((field) => {
    response[field] = item[field] || "";
  });
  response[config.urlField] = item[config.urlField] || null;
  return response;
}

function parseOptionalPosition(value, maxPosition) {
  if (value === undefined) return null;
  const position = Number(value);
  if (!Number.isInteger(position) || position < 0 || position > maxPosition) {
    return NaN;
  }
  return position;
}

async function createHomepageItem(req, res) {
  const config = HOMEPAGE_ITEM_CONFIG[req.params.collection];
  const uploadedAssets = [];

  try {
    const fields = {};
    config.textFields.forEach((field) => {
      fields[field] = sanitizeText(req.body[field], "");
    });

    if (req.params.collection === "tagline-items" && !fields.text) {
      return res
        .status(400)
        .json({ message: "text is required for a tagline item" });
    }

    const settings = await findOrCreateWebsiteSettings();
    const items = settings.homepage[config.field];
    const position = parseOptionalPosition(req.body.position, items.length);
    if (Number.isNaN(position)) {
      return res
        .status(400)
        .json({ message: `position must be between 0 and ${items.length}` });
    }

    const uploadFiles =
      req.params.collection === "hero-sections"
        ? req.files || []
        : req.file
          ? [req.file]
          : [];
    for (const file of uploadFiles) {
      uploadedAssets.push(await uploadFile(file, config.folder));
    }

    const itemCount = Math.max(uploadedAssets.length, 1);
    const createdItems = [];
    for (let index = 0; index < itemCount; index += 1) {
      const itemFields = { ...fields };
      const uploadedAsset = uploadedAssets[index];
      if (uploadedAsset) {
        itemFields[config.urlField] = uploadedAsset.url;
        itemFields[config.keyField] = uploadedAsset.key;
      }
      const item = items.create(itemFields);
      const itemPosition = position === null ? items.length : position + index;
      items.splice(itemPosition, 0, item);
      createdItems.push(item);
    }
    await settings.save();

    return res.status(201).json({
      message:
        createdItems.length === 1
          ? "Homepage item created successfully"
          : "Homepage items created successfully",
      ...(createdItems.length === 1
        ? { item: buildHomepageItemResponse(createdItems[0], config) }
        : {
            items: createdItems.map((item) =>
              buildHomepageItemResponse(item, config),
            ),
          }),
    });
  } catch (error) {
    console.error("Create homepage item error:", error);
    for (const uploadedAsset of uploadedAssets) {
      if (!uploadedAsset?.key) continue;
      await deleteFile(uploadedAsset.key).catch((cleanupError) => {
        console.error(
          "Failed to clean up uploaded homepage asset:",
          cleanupError,
        );
      });
    }
    return res.status(500).json({ message: "Internal server error" });
  }
}

async function updateHomepageItem(req, res) {
  const config = HOMEPAGE_ITEM_CONFIG[req.params.collection];
  let uploadedAsset = null;

  try {
    if (!WebsiteSettings.base.Types.ObjectId.isValid(req.params.itemId)) {
      return res.status(400).json({ message: "Invalid homepage item ID" });
    }

    const settings = await WebsiteSettings.findOne({ key: "default" }).select(
      "+homepage.heroSection.imageKey +homepage.topBanners.imageKey +homepage.taglineItems.iconKey",
    );
    const item =
      settings && getHomepageItem(settings, config.field, req.params.itemId);
    if (!item) {
      return res.status(404).json({ message: "Homepage item not found" });
    }

    const previousAssetKey = item[config.keyField];
    config.textFields.forEach((field) => {
      if (req.body[field] !== undefined) {
        item[field] = sanitizeText(req.body[field], "");
      }
    });

    const position = parseOptionalPosition(
      req.body.position,
      settings.homepage[config.field].length - 1,
    );
    if (Number.isNaN(position)) {
      return res
        .status(400)
        .json({ message: "position must be a valid item index" });
    }

    if (req.file) {
      uploadedAsset = await uploadFile(req.file, config.folder);
      item[config.urlField] = uploadedAsset.url;
      item[config.keyField] = uploadedAsset.key;
    }

    if (position !== null) {
      const items = settings.homepage[config.field];
      const currentPosition = items.findIndex(
        (candidate) => String(candidate._id) === req.params.itemId,
      );
      items.splice(currentPosition, 1);
      items.splice(position, 0, item);
    }
    await settings.save();
    if (previousAssetKey && previousAssetKey !== item[config.keyField]) {
      await deleteFile(previousAssetKey).catch((error) => {
        console.error("Failed to delete replaced homepage asset:", error);
      });
    }

    return res.status(200).json({
      message: "Homepage item updated successfully",
      item: buildHomepageItemResponse(item, config),
    });
  } catch (error) {
    console.error("Update homepage item error:", error);
    if (uploadedAsset?.key) {
      await deleteFile(uploadedAsset.key).catch((cleanupError) => {
        console.error(
          "Failed to clean up uploaded homepage asset:",
          cleanupError,
        );
      });
    }
    return res.status(500).json({ message: "Internal server error" });
  }
}

async function deleteHomepageItem(req, res) {
  const config = HOMEPAGE_ITEM_CONFIG[req.params.collection];

  try {
    if (!WebsiteSettings.base.Types.ObjectId.isValid(req.params.itemId)) {
      return res.status(400).json({ message: "Invalid homepage item ID" });
    }

    const settings = await WebsiteSettings.findOne({ key: "default" }).select(
      "+homepage.heroSection.imageKey +homepage.topBanners.imageKey +homepage.taglineItems.iconKey",
    );
    const item =
      settings && getHomepageItem(settings, config.field, req.params.itemId);
    if (!item) {
      return res.status(404).json({ message: "Homepage item not found" });
    }

    const assetKey = item[config.keyField];
    settings.homepage[config.field].pull({ _id: req.params.itemId });
    await settings.save();

    if (assetKey) {
      await deleteFile(assetKey).catch((error) => {
        console.error("Failed to delete removed homepage asset:", error);
      });
    }

    return res
      .status(200)
      .json({ message: "Homepage item deleted successfully" });
  } catch (error) {
    console.error("Delete homepage item error:", error);
    return res.status(500).json({ message: "Internal server error" });
  }
}

function buildPublicSettings(record) {
  const doc = record || {};

  return {
    ...DEFAULT_SETTINGS,
    ...doc,
    theme: mergeWithDefaults(doc.theme, DEFAULT_THEME),
    header: mergeWithDefaults(doc.header, DEFAULT_HEADER),
    footer: mergeWithDefaults(doc.footer, DEFAULT_FOOTER),
    contact: mergeWithDefaults(doc.contact, DEFAULT_CONTACT),
    socialLinks: mergeWithDefaults(doc.socialLinks, DEFAULT_SOCIAL_LINKS),
    seo: mergeWithDefaults(doc.seo, DEFAULT_SEO),
    homepage: {
      ...DEFAULT_HOMEPAGE,
      ...asPlainObject(doc.homepage, {}),
      heroSection: Array.isArray(doc.homepage?.heroSection)
        ? doc.homepage.heroSection
            .map((item) => ({
              ...(item?._id ? { _id: item._id } : {}),
              imageUrl: item?.imageUrl || null,
              heading: sanitizeText(item?.heading, ""),
              subheading: sanitizeText(item?.subheading, ""),
            }))
            .filter((item) => item.imageUrl || item.heading || item.subheading)
        : [],
      heroVideo: doc.homepage?.heroVideo?.videoUrl
        ? {
            videoUrl: doc.homepage.heroVideo.videoUrl,
            contentType: doc.homepage.heroVideo.contentType || null,
          }
        : null,
      discountBanner: {
        imageUrl: doc.homepage?.discountBanner?.imageUrl || null,
        heading: sanitizeText(doc.homepage?.discountBanner?.heading, ""),
        subheading: sanitizeText(doc.homepage?.discountBanner?.subheading, ""),
      },
      taglineItems: Array.isArray(doc.homepage?.taglineItems)
        ? doc.homepage.taglineItems
            .map((item) => ({
              ...(item?._id ? { _id: item._id } : {}),
              icon: sanitizeText(item?.icon, ""),
              text: sanitizeText(item?.text, ""),
            }))
            .filter((item) => item.icon || item.text)
        : [],
      topBanners: Array.isArray(doc.homepage?.topBanners)
        ? doc.homepage.topBanners
            .map((item) => ({
              ...(item?._id ? { _id: item._id } : {}),
              imageUrl: item?.imageUrl || null,
              alt: sanitizeText(item?.alt, ""),
            }))
            .filter((item) => item.imageUrl || item.alt)
        : [],
    },
  };
}

async function getPublicWebsiteSettings(_req, res) {
  try {
    const settings = await WebsiteSettings.findOne({ key: "default" }).lean();
    return res.status(200).json({
      settings: buildPublicSettings(settings),
    });
  } catch (error) {
    console.error("Get public website settings error:", error);
    return res.status(500).json({ message: "Internal server error" });
  }
}

async function getWebsiteSettings(_req, res) {
  try {
    const settings = await getSettingsWithHomepageItemIds();
    return res.status(200).json({
      settings: buildPublicSettings(settings),
    });
  } catch (error) {
    console.error("Get website settings error:", error);
    return res.status(500).json({ message: "Internal server error" });
  }
}

async function updateWebsiteSettings(req, res) {
  let uploadedLogo = null;
  let uploadedFavicon = null;
  let uploadedHeroImages = [];
  let uploadedDiscountBannerImage = null;
  let uploadedTopBannerImages = [];
  let uploadedTaglineItemIcons = [];

  try {
    const currentSettings = await WebsiteSettings.findOne({
      key: "default",
    }).select(
      "+logoKey +faviconKey +homepage.heroSection.imageKey +homepage.heroVideo.videoKey +homepage.discountBanner.imageKey +homepage.topBanners.imageKey +homepage.taglineItems.iconKey",
    );
    const currentHomepage = currentSettings?.homepage?.toObject
      ? currentSettings.homepage.toObject()
      : currentSettings?.homepage || {};
    const allowedStatus = ["ACTIVE", "INACTIVE"];

    const update = {};

    const companyName = sanitizeText(req.body.companyName, null);
    if (companyName !== null) {
      update.companyName = companyName || DEFAULT_SETTINGS.companyName;
    }

    const tagline = sanitizeText(req.body.tagline, null);
    if (tagline !== null) {
      update.tagline = tagline || DEFAULT_SETTINGS.tagline;
    }

    const legalName = sanitizeText(req.body.legalName, null);
    if (legalName !== null) {
      update.legalName = legalName;
    }

    const description = sanitizeText(req.body.description, null);
    if (description !== null) {
      update.description = description;
    }

    if (req.body.status !== undefined) {
      const status = String(req.body.status).trim().toUpperCase();
      if (!allowedStatus.includes(status)) {
        return res
          .status(400)
          .json({ message: "Status must be ACTIVE or INACTIVE" });
      }
      update.status = status;
    }

    const parsedHeader = asPlainObject(req.body.header, {});
    if (Object.keys(parsedHeader).length || req.body.header !== undefined) {
      update.header = {
        ...DEFAULT_HEADER,
        ...asPlainObject(req.body.header, DEFAULT_HEADER),
      };
    }

    const parsedFooter = asPlainObject(req.body.footer, {});
    if (Object.keys(parsedFooter).length || req.body.footer !== undefined) {
      update.footer = {
        ...DEFAULT_FOOTER,
        ...asPlainObject(req.body.footer, DEFAULT_FOOTER),
      };
    }

    const parsedTheme = asPlainObject(req.body.theme, {});
    if (Object.keys(parsedTheme).length || req.body.theme !== undefined) {
      update.theme = {
        ...DEFAULT_THEME,
        ...parsedTheme,
      };
    }

    const parsedContact = asPlainObject(req.body.contact, {});
    if (Object.keys(parsedContact).length || req.body.contact !== undefined) {
      update.contact = {
        ...DEFAULT_CONTACT,
        ...parsedContact,
      };
    }

    const parsedSocialLinks = asPlainObject(req.body.socialLinks, {});
    if (
      Object.keys(parsedSocialLinks).length ||
      req.body.socialLinks !== undefined
    ) {
      update.socialLinks = {
        ...DEFAULT_SOCIAL_LINKS,
        ...parsedSocialLinks,
      };
    }

    const parsedSeo = asPlainObject(req.body.seo, {});
    if (Object.keys(parsedSeo).length || req.body.seo !== undefined) {
      update.seo = {
        ...DEFAULT_SEO,
        ...parsedSeo,
        keywords: normalizeStringArray(parsedSeo.keywords),
      };
    }

    if (
      req.body.metaTitle !== undefined ||
      req.body.metaDescription !== undefined ||
      req.body.keywords !== undefined
    ) {
      update.seo = {
        ...DEFAULT_SEO,
        ...(currentSettings?.seo || {}),
        metaTitle: sanitizeText(
          req.body.metaTitle,
          currentSettings?.seo?.metaTitle || "",
        ),
        metaDescription: sanitizeText(
          req.body.metaDescription,
          currentSettings?.seo?.metaDescription || "",
        ),
        keywords: normalizeStringArray(
          req.body.keywords || currentSettings?.seo?.keywords || [],
        ),
      };
    }

    const parsedHomepage = asPlainObject(req.body.homepage, {});
    if (Object.keys(parsedHomepage).length || req.body.homepage !== undefined) {
      update.homepage = {
        ...DEFAULT_HOMEPAGE,
        ...currentHomepage,
        ...parsedHomepage,
        topNavBarText: sanitizeText(
          parsedHomepage.topNavBarText,
          currentHomepage.topNavBarText || "",
        ),
        heroSection: Array.isArray(parsedHomepage.heroSection)
          ? reconcileHomepageItems(
              parsedHomepage.heroSection,
              currentHomepage.heroSection || [],
              ["imageUrl", "heading", "subheading"],
              ["imageUrl"],
              "imageUrl",
              "imageKey",
            )
          : currentHomepage.heroSection || [],
        discountBanner: {
          ...DEFAULT_HOMEPAGE.discountBanner,
          ...(currentHomepage.discountBanner || {}),
          ...asPlainObject(parsedHomepage.discountBanner, {}),
          heading: sanitizeText(
            parsedHomepage.discountBanner?.heading,
            currentHomepage.discountBanner?.heading || "",
          ),
          subheading: sanitizeText(
            parsedHomepage.discountBanner?.subheading,
            currentHomepage.discountBanner?.subheading || "",
          ),
        },
        taglineItems: Array.isArray(parsedHomepage.taglineItems)
          ? reconcileHomepageItems(
              parsedHomepage.taglineItems,
              currentHomepage.taglineItems || [],
              ["icon", "text"],
              ["icon", "text"],
              "icon",
              "iconKey",
            )
          : currentHomepage.taglineItems || [],
        topBanners: Array.isArray(parsedHomepage.topBanners)
          ? reconcileHomepageItems(
              parsedHomepage.topBanners,
              currentHomepage.topBanners || [],
              ["imageUrl", "alt"],
              ["imageUrl"],
              "imageUrl",
              "imageKey",
            )
          : currentHomepage.topBanners || [],
      };
    }

    if (req.files?.logo?.[0]) {
      uploadedLogo = await uploadFile(req.files.logo[0], "site-settings/logo");
      if (uploadedLogo) {
        update.logoUrl = uploadedLogo.url;
        update.logoKey = uploadedLogo.key;
      }
    }

    if (req.files?.favicon?.[0]) {
      uploadedFavicon = await uploadFile(
        req.files.favicon[0],
        "site-settings/favicon",
      );
      if (uploadedFavicon) {
        update.faviconUrl = uploadedFavicon.url;
        update.faviconKey = uploadedFavicon.key;
      }
    }

    if (req.files?.heroImage?.length) {
      for (const file of req.files.heroImage) {
        uploadedHeroImages.push(
          await uploadFile(file, "site-settings/homepage/hero"),
        );
      }
      update.homepage = {
        ...DEFAULT_HOMEPAGE,
        ...currentHomepage,
        ...(update.homepage || {}),
      };
      const heroSections = [...(update.homepage.heroSection || [])];
      uploadedHeroImages.forEach((image, index) => {
        if (!image) return;
        while (heroSections.length <= index) {
          heroSections.push({
            imageUrl: null,
            imageKey: null,
            heading: "",
            subheading: "",
          });
        }
        heroSections[index] = {
          ...heroSections[index],
          imageUrl: image.url,
          imageKey: image.key,
        };
      });
      update.homepage.heroSection = heroSections;
    }

    if (req.files?.discountBannerImage?.[0]) {
      uploadedDiscountBannerImage = await uploadFile(
        req.files.discountBannerImage[0],
        "site-settings/homepage/discount-banner",
      );
      if (uploadedDiscountBannerImage) {
        update.homepage = {
          ...DEFAULT_HOMEPAGE,
          ...currentHomepage,
          ...(update.homepage || {}),
          discountBanner: {
            ...DEFAULT_HOMEPAGE.discountBanner,
            ...(currentHomepage.discountBanner || {}),
            ...(update.homepage?.discountBanner || {}),
            imageUrl: uploadedDiscountBannerImage.url,
            imageKey: uploadedDiscountBannerImage.key,
          },
        };
      }
    }

    if (req.files?.topBannerImages?.length) {
      const topBannerAltList = normalizeStringArray(req.body.topBannerAlts);
      for (const file of req.files.topBannerImages) {
        uploadedTopBannerImages.push(
          await uploadFile(file, "site-settings/homepage/top-banners"),
        );
      }

      update.homepage = {
        ...DEFAULT_HOMEPAGE,
        ...currentHomepage,
        ...(update.homepage || {}),
      };
      const topBanners = [...(update.homepage.topBanners || [])];
      uploadedTopBannerImages.forEach((image, index) => {
        if (!image) return;
        while (topBanners.length <= index) {
          topBanners.push({ imageUrl: null, imageKey: null, alt: "" });
        }
        topBanners[index] = {
          ...topBanners[index],
          imageUrl: image.url,
          imageKey: image.key,
          alt: sanitizeText(
            topBannerAltList[index],
            topBanners[index].alt || "",
          ),
        };
      });
      update.homepage.topBanners = topBanners;
    }

    if (req.files?.taglineItemIcons?.length) {
      for (const file of req.files.taglineItemIcons) {
        uploadedTaglineItemIcons.push(
          await uploadFile(file, "site-settings/homepage/tagline-icons"),
        );
      }

      const taglineIconIndices = normalizeStringArray(
        req.body.taglineIconIndices,
      )
        .map((value) => Number(value))
        .filter((value) => Number.isInteger(value) && value >= 0);

      const existingTaglineItems = Array.isArray(update.homepage?.taglineItems)
        ? update.homepage.taglineItems.map((item) => ({ ...item }))
        : Array.isArray(currentHomepage.taglineItems)
          ? currentHomepage.taglineItems.map((item) => ({ ...item }))
          : [];

      uploadedTaglineItemIcons.forEach((uploadedIcon, uploadIndex) => {
        if (!uploadedIcon) return;

        const targetIndex = Number.isInteger(taglineIconIndices[uploadIndex])
          ? taglineIconIndices[uploadIndex]
          : uploadIndex;

        while (existingTaglineItems.length <= targetIndex) {
          existingTaglineItems.push({ icon: "", text: "" });
        }

        const currentItem = existingTaglineItems[targetIndex] || {};
        existingTaglineItems[targetIndex] = {
          ...currentItem,
          icon: uploadedIcon.url,
          iconKey: uploadedIcon.key,
          ...(currentItem._id ? { _id: currentItem._id } : {}),
          text: sanitizeText(currentItem.text, ""),
        };
      });

      update.homepage = {
        ...DEFAULT_HOMEPAGE,
        ...currentHomepage,
        ...(update.homepage || {}),
        taglineItems: existingTaglineItems
          .map((item) => ({
            ...(item?._id ? { _id: item._id } : {}),
            icon: sanitizeText(item?.icon, ""),
            iconKey: sanitizeText(item?.iconKey, ""),
            text: sanitizeText(item?.text, ""),
          }))
          .filter((item) => item.icon || item.text),
      };
    }

    if (req.body.updatedBy) {
      update.updatedBy = req.body.updatedBy;
    }

    const settings = await WebsiteSettings.findOneAndUpdate(
      { key: "default" },
      {
        $set: {
          key: "default",
          ...update,
        },
      },
      {
        upsert: true,
        returnDocument: "after",
        runValidators: true,
        setDefaultsOnInsert: true,
      },
    ).lean();

    if (uploadedLogo && currentSettings?.logoKey) {
      await deleteFile(currentSettings.logoKey).catch(() => {});
    }

    if (uploadedFavicon && currentSettings?.faviconKey) {
      await deleteFile(currentSettings.faviconKey).catch(() => {});
    }

    const nextHomepage = update.homepage || currentHomepage;
    const retainedHomepageAssetKeys = new Set(
      getHomepageAssetKeys(nextHomepage),
    );
    const removedHomepageAssetKeys = getHomepageAssetKeys(
      currentHomepage,
    ).filter((key) => !retainedHomepageAssetKeys.has(key));
    if (removedHomepageAssetKeys.length) {
      await Promise.all(
        [...new Set(removedHomepageAssetKeys)].map((key) =>
          deleteFile(key).catch(() => {}),
        ),
      );
    }

    return res.status(200).json({
      message: "Website settings updated successfully",
      settings: buildPublicSettings(settings),
    });
  } catch (error) {
    console.error("Update website settings error:", error);

    if (uploadedLogo?.key) {
      await deleteFile(uploadedLogo.key).catch(() => {});
    }

    if (uploadedFavicon?.key) {
      await deleteFile(uploadedFavicon.key).catch(() => {});
    }

    if (uploadedHeroImages.length) {
      await Promise.all(
        uploadedHeroImages
          .map((image) => image?.key)
          .filter(Boolean)
          .map((key) => deleteFile(key).catch(() => {})),
      );
    }

    if (uploadedDiscountBannerImage?.key) {
      await deleteFile(uploadedDiscountBannerImage.key).catch(() => {});
    }

    if (uploadedTopBannerImages.length) {
      await Promise.all(
        uploadedTopBannerImages
          .map((image) => image?.key)
          .filter(Boolean)
          .map((key) => deleteFile(key).catch(() => {})),
      );
    }

    if (uploadedTaglineItemIcons.length) {
      await Promise.all(
        uploadedTaglineItemIcons
          .map((image) => image?.key)
          .filter(Boolean)
          .map((key) => deleteFile(key).catch(() => {})),
      );
    }

    return res.status(500).json({ message: "Internal server error" });
  }
}

module.exports = {
  getPublicWebsiteSettings,
  getWebsiteSettings,
  updateWebsiteSettings,
  createHomepageItem,
  updateHomepageItem,
  deleteHomepageItem,
  createHomepageHeroVideo,
  updateHomepageHeroVideo,
  deleteHomepageHeroVideo,
};
