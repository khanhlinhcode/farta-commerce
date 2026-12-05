import { Prop, Schema, SchemaFactory } from "@nestjs/mongoose";
import type { HydratedDocument, Types } from "mongoose";
import mongoose from "mongoose";

import {
  MEDIA_RESOURCE_TYPES,
  type MediaResourceType,
} from "../media.constants";

@Schema({ _id: false, strict: "throw" })
export class MediaRights {
  @Prop({ required: true, type: String, trim: true, maxlength: 2_000 })
  sourceUrl!: string;

  @Prop({ required: true, type: String, enum: ["OWNED", "UNSPLASH"] })
  provider!: "OWNED" | "UNSPLASH";

  @Prop({ required: true, type: String, trim: true, maxlength: 255 })
  creator!: string;

  @Prop({ required: true, type: String, trim: true, maxlength: 255 })
  license!: string;

  @Prop({ required: true, type: String, trim: true, maxlength: 2_000 })
  attributionUrl!: string;

  @Prop({ required: true, type: Boolean })
  hotlinkAllowed!: boolean;

  @Prop({ required: true, type: Boolean })
  downloadAllowed!: boolean;

  @Prop({ required: true, type: String, trim: true, maxlength: 255 })
  reviewer!: string;
}
const MediaRightsSchema = SchemaFactory.createForClass(MediaRights);

@Schema({ collection: "media_assets", strict: "throw", timestamps: true })
export class MediaAsset {
  @Prop({ required: true, type: String, enum: ["CLOUDINARY"] })
  provider!: "CLOUDINARY";

  @Prop({ required: true, type: String, trim: true, maxlength: 500 })
  publicId!: string;

  @Prop({ required: true, type: String, trim: true, maxlength: 2_000 })
  secureUrl!: string;

  @Prop({ required: true, type: String, enum: MEDIA_RESOURCE_TYPES })
  resourceType!: MediaResourceType;

  @Prop({
    required: true,
    type: String,
    trim: true,
    lowercase: true,
    maxlength: 20,
  })
  format!: string;

  @Prop({ required: true, type: Number, min: 1, max: 12_000 })
  width!: number;

  @Prop({ required: true, type: Number, min: 1, max: 12_000 })
  height!: number;

  @Prop({ required: true, type: Number, min: 1 })
  bytes!: number;

  @Prop({ type: Number, default: null, min: 0, max: 86_400 })
  durationSeconds!: number | null;

  @Prop({ type: String, default: null, maxlength: 255 })
  originalFilename!: string | null;

  @Prop({ type: String, default: null, maxlength: 500 })
  altText!: string | null;

  // Assets registered before rights were recorded must stay saveable (archive).
  @Prop({
    type: MediaRightsSchema,
    required: function (this: { isNew: boolean }) {
      return this.isNew;
    },
  })
  rights!: MediaRights;

  @Prop({ required: true, type: mongoose.Schema.Types.ObjectId })
  createdBy!: Types.ObjectId;

  @Prop({ type: Date, default: null })
  archivedAt!: Date | null;

  createdAt!: Date;
  updatedAt!: Date;
}

export type MediaAssetDocument = HydratedDocument<MediaAsset>;
export const MediaAssetSchema = SchemaFactory.createForClass(MediaAsset);
MediaAssetSchema.index(
  { publicId: 1 },
  { unique: true, name: "media_public_id_unique" },
);
MediaAssetSchema.index(
  { archivedAt: 1, createdAt: -1 },
  { name: "media_active_time" },
);
