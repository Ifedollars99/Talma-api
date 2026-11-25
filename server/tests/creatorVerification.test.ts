import { describe, expect, it } from 'vitest'
import request from 'supertest'
import { app, registerUser } from './helpers.js'

describe('Creator verification and public profiles', () => {
  it('verifies an educator with a WhatsApp group link', async () => {
    const user = await registerUser({
      username: 'FutureCreator',
      email: 'future.creator@example.com',
      role: 'creator',
    })

    // Create a post before verification so we can check the badge backfill.
    await request(app)
      .post('/api/posts')
      .set('Authorization', `Bearer ${user.accessToken}`)
      .send({ content: 'A lesson before I became a creator.' })
      .expect(201)

    const whatsappUrl = 'https://chat.whatsapp.com/FutureCreatorGroup'
    const verified = await request(app)
      .post('/api/creators/verify/whatsapp')
      .set('Authorization', `Bearer ${user.accessToken}`)
      .send({ whatsappUrl })
      .expect(200)

    expect(verified.body.user.creatorStatus).toBe('approved')
    expect(verified.body.user.role).toBe('creator')
    expect(verified.body.user.whatsappUrl).toBe(whatsappUrl)
    expect(verified.body.message).toContain('Welcome to being a creator')

    const profile = await request(app).get('/api/users/FutureCreator').expect(200)
    expect(profile.body.user.creatorStatus).toBe('approved')
    expect(profile.body.user.whatsappUrl).toBe(whatsappUrl)
    expect(profile.body.posts).toHaveLength(1)
    expect(profile.body.posts[0].authorRole).toBe('creator')
    expect(profile.body.posts[0].authorUsername).toBe('FutureCreator')
  })

  it('lets a verified educator update the WhatsApp group link', async () => {
    const user = await registerUser({
      username: 'LinkUpdater',
      email: 'link.updater@example.com',
      role: 'creator',
    })

    await request(app)
      .post('/api/creators/verify/whatsapp')
      .set('Authorization', `Bearer ${user.accessToken}`)
      .send({ whatsappUrl: 'https://chat.whatsapp.com/InitialGroup' })
      .expect(200)

    const updated = await request(app)
      .post('/api/creators/verify/whatsapp')
      .set('Authorization', `Bearer ${user.accessToken}`)
      .send({ whatsappUrl: 'https://chat.whatsapp.com/UpdatedGroup' })
      .expect(200)

    expect(updated.body.user.creatorStatus).toBe('approved')
    expect(updated.body.user.whatsappUrl).toBe('https://chat.whatsapp.com/UpdatedGroup')
    expect(updated.body.message).toContain('updated')
  })

  it('does not let Student accounts verify as educators', async () => {
    const student = await registerUser({
      username: 'StudentOnly',
      email: 'student.only@example.com',
      role: 'student',
    })

    const response = await request(app)
      .post('/api/creators/verify/whatsapp')
      .set('Authorization', `Bearer ${student.accessToken}`)
      .send({ whatsappUrl: 'https://chat.whatsapp.com/StudentGroup' })
      .expect(403)

    expect(response.body.error.message).toContain('Student accounts')
  })

  it('rejects a verification link that is not a WhatsApp group or community', async () => {
    const user = await registerUser({
      username: 'BadLinkEducator',
      email: 'bad.link@example.com',
      role: 'creator',
    })

    const response = await request(app)
      .post('/api/creators/verify/whatsapp')
      .set('Authorization', `Bearer ${user.accessToken}`)
      .send({ whatsappUrl: 'https://example.com/not-whatsapp' })
      .expect(422)

    expect(response.body.error.code).toBe('VALIDATION_ERROR')
  })

  it('lets a user save a bio and gender and exposes them publicly', async () => {
    const user = await registerUser({
      username: 'BioUser',
      email: 'bio.user@example.com',
    })

    const updated = await request(app)
      .patch('/api/users/me')
      .set('Authorization', `Bearer ${user.accessToken}`)
      .send({
        bio: 'Biology tutor from Accra.',
        gender: 'female',
        region: 'Ghana',
      })
      .expect(200)

    expect(updated.body.user.bio).toBe('Biology tutor from Accra.')
    expect(updated.body.user.gender).toBe('female')

    await request(app)
      .post('/api/posts')
      .set('Authorization', `Bearer ${user.accessToken}`)
      .send({ content: 'Cells are the building blocks of life.' })
      .expect(201)

    const profile = await request(app).get('/api/users/BioUser').expect(200)
    expect(profile.body.user.bio).toBe('Biology tutor from Accra.')
    expect(profile.body.user.gender).toBe('female')
    expect(profile.body.user.region).toBe('Ghana')
    expect(profile.body.posts).toHaveLength(1)
    // The public profile must not leak the account email.
    expect(profile.body.user.email).toBeUndefined()
  })
})
