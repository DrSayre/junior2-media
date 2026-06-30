const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || ''

export async function requestPresignedUpload(file, context) {
  if (!API_BASE_URL) {
    await wait(350)

    return {
      mode: 'local-preview',
      objectKey: [
        context.campYear,
        context.day.id,
        context.counselor.slug,
        sanitizeFileName(file.name),
      ].join('/'),
    }
  }

  const response = await fetch(`${API_BASE_URL}/presign`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      fileName: file.name,
      contentType: file.type || 'application/octet-stream',
      size: file.size,
      dayId: context.day.id,
      counselorToken: context.counselor.token,
    }),
  })

  if (!response.ok) {
    throw new Error('Could not prepare this upload. Please try again.')
  }

  return response.json()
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
