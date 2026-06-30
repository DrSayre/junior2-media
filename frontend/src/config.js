const CONFIG_URL = '/camp.json'

export async function loadCampConfig() {
  const response = await fetch(CONFIG_URL, { cache: 'no-store' })

  if (!response.ok) {
    throw new Error('Camp configuration could not be loaded.')
  }

  const config = await response.json()
  validateConfig(config)

  return config
}

export function getTokenFromUrl() {
  const params = new URLSearchParams(window.location.search)
  return params.get('token') || params.get('counselor') || ''
}

export function findCounselor(config, token) {
  if (!token) {
    return null
  }

  return config.counselors.find((counselor) => counselor.token === token) || null
}

export function detectCampDay(config, now = new Date()) {
  const today = toDateId(now)
  const matchingDay = config.days.find((day) => day.date === today)

  return matchingDay || config.days.find((day) => day.isFallback) || config.days[0]
}

function validateConfig(config) {
  const requiredArrays = ['days', 'counselors', 'allowedMimeTypes']

  for (const key of requiredArrays) {
    if (!Array.isArray(config[key])) {
      throw new Error(`Camp configuration is missing ${key}.`)
    }
  }
}

function toDateId(date) {
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')

  return `${year}-${month}-${day}`
}
