const mongoose = require("mongoose");

const ProductAttribute = require("../models/ProductAttribute");
const ProductAttributeOption = require("../models/ProductAttributeOption");

function slugify(value) {
  return String(value || "")
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 120);
}

async function validateAttributeType(type) {
  const allowed = [
    "text",
    "number",
    "boolean",
    "select",
    "multiselect",
    "color",
    "date",
  ];
  return allowed.includes(type);
}

function normalizeOptionValue(value) {
  return String(value || "")
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 120);
}

function isOptionSupportedAttributeType(type) {
  return ["select", "multiselect", "color"].includes(type);
}

function parseOptionPayload(optionItem) {
  if (typeof optionItem !== "string") {
    return null;
  }

  const label = optionItem.trim();
  if (!label) {
    return null;
  }

  return {
    label,
    value: normalizeOptionValue(label),
    sortOrder: 0,
    status: "ACTIVE",
    metadata: {},
  };
}

async function syncAttributeOptionsFromPayload({ attribute, optionsPayload }) {
  if (!Array.isArray(optionsPayload)) {
    throw new Error("options must be an array");
  }

  const resolvedOptionIds = [];
  const resolvedIdSet = new Set();

  for (const optionItem of optionsPayload) {
    const parsed = parseOptionPayload(optionItem);
    if (!parsed) {
      throw new Error("Each option must be a non-empty string label");
    }

    let optionDoc = await ProductAttributeOption.findOne({
      attribute: attribute._id,
      value: parsed.value,
      status: { $ne: "DELETED" },
    });

    if (!optionDoc) {
      const created = await ProductAttributeOption.create([
        {
          attribute: attribute._id,
          label: parsed.label,
          value: parsed.value,
          sortOrder: parsed.sortOrder,
          status: parsed.status,
          metadata: parsed.metadata,
        },
      ]);

      optionDoc = Array.isArray(created) ? created[0] : created;
    } else {
      optionDoc.label = parsed.label;
      optionDoc.sortOrder = parsed.sortOrder;
      optionDoc.status = parsed.status;
      optionDoc.metadata = parsed.metadata;
      await optionDoc.save();
    }

    const normalizedId = String(optionDoc._id);
    if (!resolvedIdSet.has(normalizedId)) {
      resolvedOptionIds.push(optionDoc._id);
      resolvedIdSet.add(normalizedId);
    }
  }

  await ProductAttributeOption.updateMany(
    {
      attribute: attribute._id,
      _id: { $nin: resolvedOptionIds },
      status: { $ne: "DELETED" },
    },
    {
      $set: { status: "DELETED" },
    },
    {},
  );

  attribute.options = resolvedOptionIds;
  await attribute.save();
}

async function listProductAttributes(_req, res) {
  try {
    const attributes = await ProductAttribute.find({
      status: { $ne: "DELETED" },
    })
      .populate({
        path: "options",
        match: { status: { $ne: "DELETED" } },
        select: "label value sortOrder status metadata",
        options: { sort: { sortOrder: 1, label: 1 } },
      })
      .sort({ name: 1 })
      .lean();

    return res.status(200).json({
      count: attributes.length,
      attributes,
    });
  } catch (error) {
    console.error("List product attributes error:", error);
    return res.status(500).json({ message: "Internal server error" });
  }
}

async function createProductAttribute(req, res) {
  try {
    const {
      name,
      description = "",
      type = "text",
      unit = "",
      options = [],
      isVariantAttribute = false,
      isFilterable = true,
      isRequired = false,
      status = "ACTIVE",
    } = req.body;

    if (!name || typeof name !== "string" || !name.trim()) {
      return res.status(400).json({ message: "Attribute name is required" });
    }

    if (!(await validateAttributeType(type))) {
      return res.status(400).json({ message: "Attribute type is invalid" });
    }

    if (status && !["ACTIVE", "INACTIVE"].includes(status)) {
      return res
        .status(400)
        .json({ message: "Attribute status must be ACTIVE or INACTIVE" });
    }

    if (!Array.isArray(options)) {
      return res.status(400).json({ message: "options must be an array" });
    }

    if (options.length > 0 && !isOptionSupportedAttributeType(type)) {
      return res
        .status(400)
        .json({
          message:
            "options are only allowed for select, multiselect, or color attribute types",
        });
    }

    const baseSlug = slugify(name);
    const slug = baseSlug || "attribute";

    const attribute = await ProductAttribute.create({
      name: name.trim(),
      slug,
      description: description?.trim?.() || "",
      type,
      unit: unit?.trim?.() || "",
      options: [],
      isVariantAttribute,
      isFilterable,
      isRequired,
      status,
    });

    if (options.length > 0) {
      await syncAttributeOptionsFromPayload({
        attribute,
        optionsPayload: options,
      });
    }

    return res.status(201).json({
      message: "Product attribute created successfully",
      attribute,
    });
  } catch (error) {
    console.error("Create product attribute error:", error);

    if (error.code === 11000) {
      return res
        .status(409)
        .json({ message: "An attribute with this name already exists" });
    }

    return res.status(500).json({ message: "Internal server error" });
  }
}

async function getProductAttribute(req, res) {
  try {
    const { id } = req.params;

    if (!mongoose.isValidObjectId(id)) {
      return res.status(400).json({ message: "Attribute ID must be valid" });
    }

    const attribute = await ProductAttribute.findOne({
      _id: id,
      status: { $ne: "DELETED" },
    }).lean();
    if (!attribute) {
      return res.status(404).json({ message: "Product attribute not found" });
    }

    return res.status(200).json({ attribute });
  } catch (error) {
    console.error("Get product attribute error:", error);
    return res.status(500).json({ message: "Internal server error" });
  }
}

async function updateProductAttribute(req, res) {
  try {
    const { id } = req.params;
    const {
      name,
      description,
      type,
      unit,
      options,
      isVariantAttribute,
      isFilterable,
      isRequired,
      status,
    } = req.body;

    if (!mongoose.isValidObjectId(id)) {
      return res.status(400).json({ message: "Attribute ID must be valid" });
    }

    const currentAttribute = await ProductAttribute.findById(id);
    if (!currentAttribute || currentAttribute.status === "DELETED") {
      return res.status(404).json({ message: "Product attribute not found" });
    }

    if (
      name !== undefined &&
      (!name || typeof name !== "string" || !name.trim())
    ) {
      return res
        .status(400)
        .json({ message: "Attribute name must be a non-empty string" });
    }

    if (type !== undefined && !(await validateAttributeType(type))) {
      return res.status(400).json({ message: "Attribute type is invalid" });
    }

    if (options !== undefined && !Array.isArray(options)) {
      return res.status(400).json({ message: "options must be an array" });
    }

    if (status !== undefined && !["ACTIVE", "INACTIVE"].includes(status)) {
      return res
        .status(400)
        .json({ message: "Attribute status must be ACTIVE or INACTIVE" });
    }

    const nextType = type !== undefined ? type : currentAttribute.type;

    if (
      options !== undefined &&
      options.length > 0 &&
      !isOptionSupportedAttributeType(nextType)
    ) {
      return res
        .status(400)
        .json({
          message:
            "options are only allowed for select, multiselect, or color attribute types",
        });
    }

    const attributeDoc = await ProductAttribute.findById(id);

    if (name !== undefined) {
      attributeDoc.name = name.trim();
      attributeDoc.slug = slugify(name);
    }

    if (description !== undefined)
      attributeDoc.description = description?.trim?.() || "";
    if (type !== undefined) attributeDoc.type = type;
    if (unit !== undefined) attributeDoc.unit = unit?.trim?.() || "";
    if (isVariantAttribute !== undefined)
      attributeDoc.isVariantAttribute = Boolean(isVariantAttribute);
    if (isFilterable !== undefined)
      attributeDoc.isFilterable = Boolean(isFilterable);
    if (isRequired !== undefined) attributeDoc.isRequired = Boolean(isRequired);
    if (status !== undefined) attributeDoc.status = status;

    if (options !== undefined) {
      await syncAttributeOptionsFromPayload({
        attribute: attributeDoc,
        optionsPayload: options,
      });
    } else {
      await attributeDoc.save();
    }

    if (!isOptionSupportedAttributeType(attributeDoc.type)) {
      await ProductAttributeOption.updateMany(
        {
          attribute: attributeDoc._id,
          status: { $ne: "DELETED" },
        },
        {
          $set: { status: "DELETED" },
        },
      );

      attributeDoc.options = [];
      await attributeDoc.save();
    }

    const attribute = await ProductAttribute.findById(id).lean();

    return res.status(200).json({
      message: "Product attribute updated successfully",
      attribute,
    });
  } catch (error) {
    console.error("Update product attribute error:", error);

    if (error.code === 11000) {
      return res
        .status(409)
        .json({ message: "An attribute with this name already exists" });
    }

    return res.status(500).json({ message: "Internal server error" });
  }
}

async function softDeleteProductAttribute(req, res) {
  try {
    const { id } = req.params;

    // Validate attribute ID
    if (!mongoose.isValidObjectId(id)) {
      return res.status(400).json({
        message: "Invalid product attribute ID",
      });
    }

    // Find the attribute
    const attribute = await ProductAttribute.findById(id);

    if (!attribute) {
      return res.status(404).json({
        message: "Product attribute not found",
      });
    }

    // Permanently delete associated options
    await ProductAttributeOption.deleteMany({
      attribute: attribute._id,
    });

    // Permanently delete the attribute
    await ProductAttribute.findByIdAndDelete(id);

    return res.status(200).json({
      message: "Product attribute and associated options deleted permanently",
      attributeId: id,
    });
  } catch (error) {
    console.error("Delete product attribute error:", error);

    return res.status(500).json({
      message: "Internal server error",
    });
  }
}

module.exports = {
  listProductAttributes,
  createProductAttribute,
  getProductAttribute,
  updateProductAttribute,
  softDeleteProductAttribute,
};
