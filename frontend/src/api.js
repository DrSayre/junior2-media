import { detectCampDay, findCounselor } from './config.js'

const API_BASE_URL = import.meta.env?.VITE_API_BASE_URL || ''

export async function validateUploadSession({ campConfig, counselorToken }) {
  if (!API_BASE_URL) {
    await wait(150)
    return mockValidateUploadSession(campConfig, counselorToken)
  }

  const response = await fetch(`${API_BASE_URL}/upload-session`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ counselorToken }),
  })

  return parseApiResponse(response, 'Could not validate this counselor QR code.')
}

export async function requestUploadContract(file, context) {
  const requestBody = {
    originalFileName: file.name,
    contentType: file.type || 'application/octet-stream',
    sizeBytes: file.size,
    counselorToken: context.counselorToken,
  }

  if (!API_BASE_URL) {
    await wait(350)
    return mockCreateUploadContract(requestBody, context.campConfig)
  }

  const response = await fetch(`${API_BASE_URL}/uploads`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(requestBody),
  })

  return parseApiResponse(response, 'Could not prepare this upload. Please try again.')
}

async function parseApiResponse(response, fallbackMessage) {
  const payload = await response.json().catch(() => ({}))

  if (!response.ok) {
    throw new Error(payload.message || fallbackMessage)
  }

  return payload
}

function mockValidateUploadSession(campConfig, counselorToken) {
  const counselor = findCounselor(campConfig, counselorToken)

  if (!counselor) {
    return {
      valid: false,
      message: 'Scan your counselor QR code to unlock uploads.',
    }
  }

  return {
    valid: true,
    counselor: toCounselorIdentity(counselor),
    campDay: detectCampDay(campConfig),
    acceptedContentTypes: campConfig.allowedMimeTypes,
  }
}

function mockCreateUploadContract(body, campConfig) {
  const session = mockValidateUploadSession(campConfig, body.counselorToken)

  if (!session.valid) {
    throw new Error('This counselor token is not valid for uploads.')
  }

  const uploadId = crypto.randomUUID()
  const uploadedAt = new Date().toISOString()
  const originalFileName = body.originalFileName || 'upload'
  const contentType = body.contentType || 'application/octet-stream'
  const objectKey = buildObjectKey({
    campYear: campConfig.year,
    campDay: session.campDay,
    uploadId,
    originalFileName,
  })

  return {
    uploadId,
    status: 'pending-upload',
    uploadedAt,
    objectKey,
    originalFileName,
    contentType,
    sizeBytes: body.sizeBytes,
    mediaKind: getMediaKind(contentType),
    counselor: session.counselor,
    campDay: session.campDay,
    metadata: {
      uploadId,
      originalFileName,
      contentType,
      sizeBytes: String(body.sizeBytes),
      counselorToken: session.counselor.token,
      counselorSlug: session.counselor.slug,
      campDayId: session.campDay.id,
      campDayLabel: session.campDay.label,
      campYear: campConfig.year,
      status: 'pending-upload',
      uploadedAt,
    },
    upload: {
      method: 'POST',
      url: 'mock://s3-presigned-post',
      fields: {
        key: objectKey,
        'Content-Type': contentType,
        'x-amz-meta-upload-id': uploadId,
        'x-amz-meta-original-file-name': originalFileName,
        'x-amz-meta-counselor-token': session.counselor.token,
        'x-amz-meta-camp-day-id': session.campDay.id,
        'x-amz-meta-status': 'pending-upload',
        'x-amz-meta-uploaded-at': uploadedAt,
      },
    },
  }
}

function toCounselorIdentity(counselor) {
  return {
    token: counselor.token,
    name: counselor.name,
    slug: counselor.slug,
    cabin: counselor.cabin || 'Unassigned',
  }
}

function buildObjectKey({ campYear, campDay, uploadId, originalFileName }) {
  return [
    'uploads',
    campYear,
    campDay.id,
    uploadId,
    sanitizeFileName(originalFileName),
  ].join('/')
}

function getMediaKind(contentType) {
  if (contentType.startsWith('image/')) {
    return 'photo'
  }

  if (contentType.startsWith('video/')) {
    return 'video'
  }

  return 'file'
}

function sanitizeFileName(fileName) {
  return fileName
    .toLowerCase()
    .replace(/[^a-z0-9._-]+/g, '-')
    .replace(/^-+|-+$/g, '')
}

function wait(ms) {
  return new Promise((resolve) => {
    window.setTimeout(resolve, ms)
  })
}
