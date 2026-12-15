import express from "express";
import mongoose from "mongoose";
import WorkspaceItem from "../models/WorkspaceItem.js";

const router = express.Router();
const MAX_CONTENT_LENGTH = 900000;

router.use((req, res, next) => {
  if (!req.session?.userId) {
    return res.status(401).json({ message: "Please log in to access your workspace." });
  }

  next();
});

function serializeItem(item, includeContent = false) {
  const serialized = {
    id: item._id.toString(),
    title: item.title,
    type: item.type,
    color: item.color,
    isStarred: item.isStarred,
    createdAt: item.createdAt,
    updatedAt: item.updatedAt,
  };

  if (includeContent) serialized.content = item.content;
  return serialized;
}

function validateTitle(title) {
  return typeof title === "string" && title.trim().length > 0 && title.trim().length <= 120;
}

router.get("/items", async (req, res) => {
  const items = await WorkspaceItem.find({ owner: req.session.userId })
    .select("-content")
    .sort({ updatedAt: -1 })
    .lean();

  res.json({ items: items.map(serializeItem) });
});

router.post("/items", async (req, res) => {
  const { title, type, color, content } = req.body || {};
  if (!validateTitle(title)) {
    return res.status(400).json({ message: "Title must be between 1 and 120 characters." });
  }
  if (!["Document", "Whiteboard"].includes(type)) {
    return res.status(400).json({ message: "Choose Document or Whiteboard." });
  }
  if (color !== undefined && !["blue", "purple", "green"].includes(color)) {
    return res.status(400).json({ message: "Choose a valid workspace item color." });
  }
  if (content !== undefined && typeof content !== "string") {
    return res.status(400).json({ message: "Document content must be text." });
  }
  if (content !== undefined && content.length > MAX_CONTENT_LENGTH) {
    return res.status(413).json({ message: "Document content is too large to save." });
  }
  if (type === "Whiteboard" && content) {
    return res.status(400).json({ message: "Whiteboards do not accept document content." });
  }

  const item = await WorkspaceItem.create({
    owner: req.session.userId,
    title: title.trim(),
    type,
    color: color || (type === "Document" ? "blue" : "purple"),
    content: type === "Document" ? content || "" : "",
  });

  res.status(201).json({ item: serializeItem(item) });
});

router.get("/items/:id", async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) {
    return res.status(404).json({ message: "Workspace item not found." });
  }

  const item = await WorkspaceItem.findOne({
    _id: req.params.id,
    owner: req.session.userId,
  });
  if (!item) {
    return res.status(404).json({ message: "Workspace item not found." });
  }

  res.json({ item: serializeItem(item, true) });
});

router.patch("/items/:id", async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) {
    return res.status(404).json({ message: "Workspace item not found." });
  }

  const item = await WorkspaceItem.findOne({
    _id: req.params.id,
    owner: req.session.userId,
  });
  if (!item) {
    return res.status(404).json({ message: "Workspace item not found." });
  }

  const body = req.body || {};
  const hasTitle = Object.prototype.hasOwnProperty.call(body, "title");
  const hasStarred = Object.prototype.hasOwnProperty.call(body, "isStarred");
  const hasContent = Object.prototype.hasOwnProperty.call(body, "content");

  if (!hasTitle && !hasStarred && !hasContent) {
    return res.status(400).json({ message: "Provide a title, star status, or document content to update." });
  }
  if (hasTitle && !validateTitle(body.title)) {
    return res.status(400).json({ message: "Title must be between 1 and 120 characters." });
  }
  if (hasStarred && typeof body.isStarred !== "boolean") {
    return res.status(400).json({ message: "Star status must be true or false." });
  }
  if (hasContent && (item.type !== "Document" || typeof body.content !== "string")) {
    return res.status(400).json({ message: "Only documents can receive valid text content." });
  }
  if (hasContent && body.content.length > MAX_CONTENT_LENGTH) {
    return res.status(413).json({ message: "Document content is too large to save." });
  }

  if (hasTitle) item.title = body.title.trim();
  if (hasStarred) item.isStarred = body.isStarred;
  if (hasContent) item.content = body.content;
  await item.save();

  res.json({ item: serializeItem(item) });
});

router.delete("/items/:id", async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) {
    return res.status(404).json({ message: "Workspace item not found." });
  }

  const result = await WorkspaceItem.deleteOne({
    _id: req.params.id,
    owner: req.session.userId,
  });
  if (result.deletedCount === 0) {
    return res.status(404).json({ message: "Workspace item not found." });
  }

  res.json({ message: "Workspace item deleted." });
});

export default router;
