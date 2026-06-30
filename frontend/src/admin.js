const MOCK_MEDIA_URL = '/mock-media.json'

export async function loadMockMedia() {
  const response = await fetch(MOCK_MEDIA_URL, { cache: 'no-store' })

  if (!response.ok) {
    throw new Error('Mock media data could not be loaded.')
  }

  return response.json()
}

export function getAdminModel(config, mediaItems, filters) {
  const visibleItems = mediaItems.filter((item) => {
    const dayMatches = filters.dayId === 'all' || item.campDay.id === filters.dayId
    const statusMatches = filters.status === 'all' || item.status === filters.status

    return dayMatches && statusMatches
  })

  return {
    stats: getStats(mediaItems),
    days: config.days,
    items: visibleItems,
    recentItems: [...visibleItems].sort((a, b) => new Date(b.uploadedAt) - new Date(a.uploadedAt)),
    counselorSummary: getCounselorSummary(mediaItems),
    storageNeeds: getStorageNeeds(),
  }
}

function getStats(items) {
  const videos = items.filter((item) => item.mediaKind === 'video')
  const photos = items.filter((item) => item.mediaKind === 'photo')
  const reviewCount = items.filter((item) => item.status === 'needs-review').length
  const totalBytes = items.reduce((sum, item) => sum + item.sizeBytes, 0)

  return {
    total: items.length,
    photos: photos.length,
    videos: videos.length,
    reviewCount,
    totalBytes,
  }
}

function getCounselorSummary(items) {
  const summaries = new Map()

  for (const item of items) {
    const current = summaries.get(item.counselor.token) || {
      name: item.counselor.name,
      count: 0,
      reviewCount: 0,
      tokens: new Set(),
    }

    current.count += 1
    current.reviewCount += item.status === 'needs-review' ? 1 : 0
    current.tokens.add(item.counselor.token)
    summaries.set(item.counselor.token, current)
  }

  return [...summaries.values()]
    .map((summary) => ({
      ...summary,
      tokens: [...summary.tokens].join(', '),
    }))
    .sort((a, b) => b.count - a.count)
}

function getStorageNeeds() {
  return [
    'uploadId and UUID-style objectKey',
    'originalFileName, contentType, sizeBytes, mediaKind',
    'validated counselor identity from counselorToken',
    'campDay from the backend config',
    'status and uploadedAt from the upload contract',
  ]
}
