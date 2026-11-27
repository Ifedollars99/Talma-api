import { describe, expect, it } from 'vitest'
import request from 'supertest'
import { app, registerUser } from './helpers.js'

// Multer only inspects the declared MIME type, so the bytes do not matter here.
const SAMPLE = Buffer.from('talma-media')

describe('Post media uploads', () => {
  it('requires authentication', async () => {
    await request(app)
      .post('/api/uploads/post-media')
      .attach('file', SAMPLE, { filename: 'photo.png', contentType: 'image/png' })
      .expect(401)
  })

  it('accepts a photo', async () => {
    const { accessToken } = await registerUser()

    const response = await request(app)
      .post('/api/uploads/post-media')
      .set('Authorization', `Bearer ${accessToken}`)
      .attach('file', SAMPLE, { filename: 'photo.png', contentType: 'image/png' })
      .expect(201)

    expect(response.body.mediaType).toBe('image')
    expect(response.body.url).toContain('/uploads/post-media/')
  })

  it('accepts a video', async () => {
    const { accessToken } = await registerUser()

    const response = await request(app)
      .post('/api/uploads/post-media')
      .set('Authorization', `Bearer ${accessToken}`)
      .attach('file', SAMPLE, { filename: 'lecture.mp4', contentType: 'video/mp4' })
      .expect(201)

    expect(response.body.mediaType).toBe('video')
  })

  it('rejects an audio file', async () => {
    const { accessToken } = await registerUser()

    const response = await request(app)
      .post('/api/uploads/post-media')
      .set('Authorization', `Bearer ${accessToken}`)
      .attach('file', SAMPLE, { filename: 'voice.mp3', contentType: 'audio/mpeg' })
      .expect(400)

    expect(response.body.error.code).toBe('BAD_REQUEST')
    expect(response.body.error.message).toMatch(/audio files are not supported/i)
  })

  it('rejects a PDF as post media', async () => {
    const { accessToken } = await registerUser()

    await request(app)
      .post('/api/uploads/post-media')
      .set('Authorization', `Bearer ${accessToken}`)
      .attach('file', SAMPLE, { filename: 'outline.pdf', contentType: 'application/pdf' })
      .expect(400)
  })
})

describe('Profile photo uploads', () => {
  it('requires authentication', async () => {
    await request(app)
      .post('/api/uploads/avatar')
      .attach('file', SAMPLE, { filename: 'avatar.png', contentType: 'image/png' })
      .expect(401)
  })

  it('accepts an image', async () => {
    const { accessToken } = await registerUser()

    const response = await request(app)
      .post('/api/uploads/avatar')
      .set('Authorization', `Bearer ${accessToken}`)
      .attach('file', SAMPLE, { filename: 'avatar.webp', contentType: 'image/webp' })
      .expect(201)

    expect(response.body.url).toContain('/uploads/avatars/')
    expect(response.body.size).toBe(SAMPLE.length)
  })

  it('serves the uploaded photo without authentication', async () => {
    const { accessToken } = await registerUser()

    const uploaded = await request(app)
      .post('/api/uploads/avatar')
      .set('Authorization', `Bearer ${accessToken}`)
      .attach('file', SAMPLE, { filename: 'avatar.png', contentType: 'image/png' })
      .expect(201)

    const photo = await request(app).get(uploaded.body.url).expect(200)
    expect(photo.headers['content-type']).toMatch(/^image\/png/)
    expect(photo.body).toEqual(SAMPLE)
  })

  it('saves the stored photo URL on the profile', async () => {
    const user = await registerUser({ username: 'PhotoUser' })

    const uploaded = await request(app)
      .post('/api/uploads/avatar')
      .set('Authorization', `Bearer ${user.accessToken}`)
      .attach('file', SAMPLE, { filename: 'avatar.png', contentType: 'image/png' })
      .expect(201)

    const updated = await request(app)
      .patch('/api/users/me')
      .set('Authorization', `Bearer ${user.accessToken}`)
      .send({ avatarUrl: uploaded.body.url })
      .expect(200)

    expect(updated.body.user.avatarUrl).toBe(uploaded.body.url)
  })

  it('removes the previous photo when the profile photo changes', async () => {
    const user = await registerUser({ username: 'PhotoSwapUser' })

    const first = await request(app)
      .post('/api/uploads/avatar')
      .set('Authorization', `Bearer ${user.accessToken}`)
      .attach('file', SAMPLE, { filename: 'first.png', contentType: 'image/png' })
      .expect(201)

    await request(app)
      .patch('/api/users/me')
      .set('Authorization', `Bearer ${user.accessToken}`)
      .send({ avatarUrl: first.body.url })
      .expect(200)

    const second = await request(app)
      .post('/api/uploads/avatar')
      .set('Authorization', `Bearer ${user.accessToken}`)
      .attach('file', SAMPLE, { filename: 'second.png', contentType: 'image/png' })
      .expect(201)

    await request(app)
      .patch('/api/users/me')
      .set('Authorization', `Bearer ${user.accessToken}`)
      .send({ avatarUrl: second.body.url })
      .expect(200)

    await request(app).get(first.body.url).expect(404)
    await request(app).get(second.body.url).expect(200)
  })

  it('rejects a video as a profile photo', async () => {
    const { accessToken } = await registerUser()

    await request(app)
      .post('/api/uploads/avatar')
      .set('Authorization', `Bearer ${accessToken}`)
      .attach('file', SAMPLE, { filename: 'clip.mp4', contentType: 'video/mp4' })
      .expect(400)
  })
})
