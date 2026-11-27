import mongoose, { Schema, type Model } from 'mongoose'

/**
 * Profile photos are kept in MongoDB rather than the API host's disk.
 *
 * Render and similar hosts wipe the filesystem on every deploy or restart,
 * which made uploaded avatars disappear in production. MongoDB Atlas already
 * stores the rest of the app, so keeping these small image bytes here makes
 * them survive deployments without adding another storage service.
 */
export interface AvatarFileDocument {
  /** The account that uploaded the photo. */
  user: mongoose.Types.ObjectId
  contentType: string
  size: number
  data: Buffer
  createdAt: Date
  updatedAt: Date
}

const avatarFileSchema = new Schema<AvatarFileDocument>(
  {
    user: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    contentType: { type: String, required: true },
    size: { type: Number, required: true },
    data: { type: Buffer, required: true },
  },
  { timestamps: true, versionKey: false },
)

export const AvatarFileModel: Model<AvatarFileDocument> =
  (mongoose.models.AvatarFile as Model<AvatarFileDocument>) ??
  mongoose.model<AvatarFileDocument>('AvatarFile', avatarFileSchema)

/**
 * Returns the stored avatar id when `url` points at the Mongo avatar route.
 * Used to clean up the previous photo when a new one replaces it.
 */
export function avatarFileIdFromUrl(url: string | undefined | null): string | null {
  if (!url) return null
  const match = url.match(/\/api\/uploads\/avatars\/([a-f\d]{24})(?:$|[?#])/i)
  return match?.[1] ?? null
}
