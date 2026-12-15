import mongoose from "mongoose";

const workspaceItemSchema = new mongoose.Schema(
  {
    owner: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },
    title: {
      type: String,
      required: true,
      trim: true,
      minlength: 1,
      maxlength: 120,
    },
    type: {
      type: String,
      enum: ["Document", "Whiteboard"],
      required: true,
    },
    color: {
      type: String,
      enum: ["blue", "purple", "green"],
      default: "blue",
    },
    isStarred: {
      type: Boolean,
      default: false,
    },
    content: {
      type: String,
      default: "",
      maxlength: 900000,
    },
  },
  { timestamps: true }
);

workspaceItemSchema.index({ owner: 1, updatedAt: -1 });

export default mongoose.model("WorkspaceItem", workspaceItemSchema);
