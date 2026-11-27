/**
 * Moves profile photos that were written to the API host's local disk into
 * MongoDB, where they survive redeploys on hosts like Render.
 *
 *   npm run avatars:migrate --workspace server
 *
 * Safe to run more than once: accounts that already use the MongoDB avatar
 * route are skipped, and missing files are reported instead of deleted.
 */
import fs from 'node:fs/promises'
import path from 'node:path'
import mongoose from 'mongoose'
import { connectDatabase, disconnectDatabase } from './connect.js'
import { logger } from '../config/logger.js'
import { UserModel } from '../modules/users/user.model.js'
import { PostModel } from '../modules/posts/post.model.js'
import { AvatarFileModel } from '../modules/uploads/avatar.model.js'
import { AVATAR_DIR, uploadRoot } from '../modules/uploads/upload.service.js'

const CONTENT_TYPES: Record<string, string> = {
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.png': 'image/png',
  '.gif': 'image/gif',
  '.webp': 'image/webp',
}

/** Pulls `<filename>` out of a legacy `/uploads/avatars/<filename>` URL. */
function legacyFilename(url: string): string | null {
  try {
    const pathname = new URL(url, 'http://localhost').pathname
    const match = pathname.match(/\/uploads\/avatars\/([^/]+)$/)
    const filename = match?.[1]
    if (!filename) return null
    const decoded = decodeURIComponent(filename)
    return path.basename(decoded) === decoded ? decoded : null
  } catch {
    return null
  }
}

async function readLocalFile(filename: string): Promise<Buffer | null> {
  try {
    return await fs.readFile(path.join(uploadRoot, AVATAR_DIR, filename))
  } catch {
    return null
  }
}

async function fetchRemoteFile(
  url: string,
): Promise<{ data: Buffer; contentType?: string } | null> {
  if (!/^https?:\/\//i.test(url)) return null
  try {
    const response = await fetch(url, { signal: AbortSignal.timeout(15_000) })
    if (!response.ok) return null
    return {
      data: Buffer.from(await response.arrayBuffer()),
      contentType: response.headers.get('content-type') ?? undefined,
    }
  } catch {
    return null
  }
}

async function migrateAvatars(): Promise<void> {
  await connectDatabase()

  const users = await UserModel.find({
    avatarUrl: { $regex: '/uploads/avatars/', $options: 'i' },
  }).select('_id username email avatarUrl')

  let migrated = 0
  let missing = 0

  for (const user of users) {
    const filename = legacyFilename(user.avatarUrl)
    if (!filename) {
      logger.warn(
        { email: user.email, avatarUrl: user.avatarUrl },
        'Avatar URL does not contain a usable filename',
      )
      missing += 1
      continue
    }

    let data = await readLocalFile(filename)
    let contentType = CONTENT_TYPES[path.extname(filename).toLowerCase()]

    if (!data) {
      const remote = await fetchRemoteFile(user.avatarUrl)
      if (remote) {
        data = remote.data
        if (remote.contentType?.startsWith('image/')) {
          contentType = remote.contentType
        }
      }
    }

    if (!data) {
      logger.warn(
        { email: user.email, avatarUrl: user.avatarUrl, filename },
        'Avatar file is no longer available; the profile will fall back to initials',
      )
      missing += 1
      continue
    }

    const stored = await AvatarFileModel.create({
      user: user._id,
      contentType: contentType ?? 'application/octet-stream',
      size: data.length,
      data,
    })
    const newUrl = `/api/uploads/avatars/${stored._id}`

    await UserModel.updateOne({ _id: user._id }, { $set: { avatarUrl: newUrl } })
    await PostModel.updateMany({ author: user._id }, { $set: { authorAvatarUrl: newUrl } })

    migrated += 1
    logger.info({ email: user.email, avatarUrl: newUrl }, 'Avatar moved into MongoDB')
  }

  logger.info({ migrated, missing, total: users.length }, 'Avatar migration finished')
}

migrateAvatars()
  .then(disconnectDatabase)
  .catch(async (error) => {
    logger.error({ err: error }, 'Avatar migration failed')
    await mongoose.disconnect().catch(() => undefined)
    process.exitCode = 1
  })
