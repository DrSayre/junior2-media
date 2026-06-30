import { requestUploadContract, validateUploadSession } from './api.js'
import { getAdminModel, loadMockMedia } from './admin.js'
import { detectCampDay, getTokenFromUrl, loadCampConfig } from './config.js'
import './style.css'

const state = {
  config: null,
  counselor: null,
  day: null,
  files: [],
  uploadContracts: [],
  mediaItems: [],
  adminFilters: {
    dayId: 'all',
    status: 'all',
  },
  route: getRoute(),
  status: 'loading',
  message: 'Loading camp settings...',
}

init()

async function init() {
  try {
    state.config = await loadCampConfig()
    state.day = detectCampDay(state.config)

    if (state.route === 'admin') {
      const mockMedia = await loadMockMedia()
      state.mediaItems = mockMedia.items
      state.status = 'ready'
      state.message = 'Review the camp media pipeline.'
    } else {
      const session = await validateUploadSession({
        campConfig: state.config,
        counselorToken: getTokenFromUrl(),
      })

      state.counselor = session.counselor || null
      state.day = session.campDay || state.day
      state.status = session.valid ? 'ready' : 'missing-token'
      state.message = session.valid
        ? 'Choose photos or videos from today.'
        : session.message
    }
  } catch (error) {
    state.status = 'error'
    state.message = error.message
  }

  render()
}

function render() {
  if (state.route === 'admin') {
    renderAdmin()
    return
  }

  document.querySelector('#app').innerHTML = `
    <main class="shell">
      <section class="masthead">
        <p class="eyebrow">${state.config?.campName || 'Junior 2'}</p>
        <h1>Media Hub</h1>
        <p class="lede">Upload camp photos and videos straight to the year archive.</p>
      </section>

      <section class="upload-panel" aria-live="polite">
        ${renderIdentity()}
        ${renderUploader()}
      </section>
    </main>
  `

  bindEvents()
}

function renderAdmin() {
  const model = getAdminModel(state.config, state.mediaItems, state.adminFilters)

  document.querySelector('#app').innerHTML = `
    <main class="admin-shell">
      <header class="admin-header">
        <div>
          <p class="eyebrow">${state.config?.campName || 'Junior 2'} Admin</p>
          <h1>Media Review</h1>
          <p class="lede">Mock dashboard for shaping the upload metadata contract.</p>
        </div>
        <a class="text-link" href="/?token=demo-counselor">Uploader</a>
      </header>

      <section class="metric-grid" aria-label="Media summary">
        ${renderMetric('Total files', model.stats.total)}
        ${renderMetric('Photos', model.stats.photos)}
        ${renderMetric('Videos', model.stats.videos)}
        ${renderMetric('Needs review', model.stats.reviewCount)}
        ${renderMetric('Storage', formatBytes(model.stats.totalBytes))}
      </section>

      <section class="admin-layout">
        <aside class="admin-sidebar">
          <div class="filter-block">
            <label for="day-filter">Camp day</label>
            <select id="day-filter">
              <option value="all">All days</option>
              ${state.config.days
                .map(
                  (day) =>
                    `<option value="${day.id}" ${state.adminFilters.dayId === day.id ? 'selected' : ''}>${day.label}</option>`,
                )
                .join('')}
            </select>
          </div>
          <div class="filter-block">
            <label for="status-filter">Review status</label>
            <select id="status-filter">
              ${['all', 'approved', 'needs-review', 'private']
                .map(
                  (status) =>
                    `<option value="${status}" ${state.adminFilters.status === status ? 'selected' : ''}>${formatStatus(status)}</option>`,
                )
                .join('')}
            </select>
          </div>

          <div class="contract-panel">
            <h2>Upload Contract</h2>
            <ul>
              ${model.storageNeeds.map((need) => `<li>${need}</li>`).join('')}
            </ul>
          </div>

          <div class="contract-panel">
            <h2>Counselors</h2>
            <ul>
              ${model.counselorSummary.map(renderCounselorSummary).join('')}
            </ul>
          </div>
        </aside>

        <section class="media-board">
          <div class="board-header">
            <div>
              <h2>Incoming Media</h2>
              <p>${model.items.length} item${model.items.length === 1 ? '' : 's'} in this view</p>
            </div>
          </div>
          <div class="media-grid">
            ${model.recentItems.map(renderMediaCard).join('')}
          </div>
        </section>
      </section>
    </main>
  `

  bindAdminEvents()
}

function renderIdentity() {
  const dayLabel = state.day ? `${state.day.label} - ${state.day.date}` : 'Detecting day'
  const counselorLabel = state.counselor ? state.counselor.name : 'QR required'

  return `
    <div class="status-grid">
      <div>
        <span>Camp day</span>
        <strong>${dayLabel}</strong>
      </div>
      <div>
        <span>Counselor</span>
        <strong>${counselorLabel}</strong>
      </div>
    </div>
    <p class="notice ${state.status}">${state.message}</p>
  `
}

function renderUploader() {
  const disabled = state.status !== 'ready'
  const fileList = state.files.length
    ? state.files.map(renderFile).join('')
    : '<li class="empty">No files selected yet.</li>'
  const contracts = state.uploadContracts.length ? renderUploadContracts() : ''

  return `
    <form class="upload-form">
      <label class="drop-zone ${disabled ? 'disabled' : ''}">
        <input
          id="media-files"
          type="file"
          accept="${state.config?.allowedMimeTypes?.join(',') || 'image/*,video/*'}"
          multiple
          ${disabled ? 'disabled' : ''}
        />
        <span class="drop-icon" aria-hidden="true">+</span>
        <span class="drop-title">Select photos or videos</span>
        <span class="drop-copy">Images and short clips from your phone are welcome.</span>
      </label>

      <ul class="file-list">${fileList}</ul>

      <button class="primary-action" type="submit" ${disabled || !state.files.length ? 'disabled' : ''}>
        Prepare upload contract
      </button>
      ${contracts}
    </form>
  `
}

function renderFile(file) {
  return `
    <li>
      <div>
        <strong>${file.name}</strong>
        <span>${formatBytes(file.size)} - ${file.type || 'unknown type'}</span>
      </div>
    </li>
  `
}

function bindEvents() {
  const input = document.querySelector('#media-files')
  const form = document.querySelector('.upload-form')

  input?.addEventListener('change', (event) => {
    state.files = Array.from(event.target.files).filter(isAllowedFile)
    state.message = state.files.length
      ? `${state.files.length} file${state.files.length === 1 ? '' : 's'} ready.`
      : 'No supported photos or videos were selected.'
    render()
  })

  form?.addEventListener('submit', async (event) => {
    event.preventDefault()
    await prepareUploads()
  })
}

function bindAdminEvents() {
  document.querySelector('#day-filter')?.addEventListener('change', (event) => {
    state.adminFilters.dayId = event.target.value
    render()
  })

  document.querySelector('#status-filter')?.addEventListener('change', (event) => {
    state.adminFilters.status = event.target.value
    render()
  })
}

async function prepareUploads() {
  state.status = 'uploading'
  state.message = 'Preparing secure upload links...'
  render()

  try {
    const results = await Promise.all(
      state.files.map((file) =>
        requestUploadContract(file, {
          campConfig: state.config,
          counselorToken: state.counselor.token,
        }),
      ),
    )

    state.status = 'ready'
    state.message = `Prepared ${results.length} backend upload contract${results.length === 1 ? '' : 's'}.`
    state.uploadContracts = results
    state.files = []
  } catch (error) {
    state.status = 'error'
    state.message = error.message
  }

  render()
}

function renderUploadContracts() {
  return `
    <section class="contract-results" aria-label="Prepared upload contracts">
      <h2>Prepared Contracts</h2>
      <ul>
        ${state.uploadContracts
          .map(
            (contract) => `
              <li>
                <strong>${contract.originalFileName}</strong>
                <span>${contract.objectKey}</span>
                <small>${contract.status} - ${contract.contentType} - ${formatBytes(contract.sizeBytes)}</small>
              </li>
            `,
          )
          .join('')}
      </ul>
    </section>
  `
}

function isAllowedFile(file) {
  return state.config.allowedMimeTypes.some((type) => {
    if (type.endsWith('/*')) {
      return file.type.startsWith(type.replace('/*', '/'))
    }

    return file.type === type
  })
}

function formatBytes(bytes) {
  if (!bytes) {
    return '0 B'
  }

  const units = ['B', 'KB', 'MB', 'GB']
  const index = Math.min(Math.floor(Math.log(bytes) / Math.log(1024)), units.length - 1)
  const value = bytes / 1024 ** index

  return `${value.toFixed(value >= 10 || index === 0 ? 0 : 1)} ${units[index]}`
}

function getRoute() {
  const params = new URLSearchParams(window.location.search)
  return params.has('admin') ? 'admin' : 'upload'
}

function renderMetric(label, value) {
  return `
    <article class="metric">
      <span>${label}</span>
      <strong>${value}</strong>
    </article>
  `
}

function renderCounselorSummary(summary) {
  return `
    <li>
      <strong>${summary.name}</strong>
      <span>${summary.count} uploads - ${summary.reviewCount} to review - ${summary.tokens}</span>
    </li>
  `
}

function renderMediaCard(item) {
  return `
    <article class="media-card">
      <img src="${item.thumbnailUrl}" alt="" loading="lazy" />
      <div class="media-card-body">
        <div class="media-card-topline">
          <span class="status-pill ${item.status}">${formatStatus(item.status)}</span>
          <span>${item.mediaKind}${item.durationSeconds ? ` - ${item.durationSeconds}s` : ''}</span>
        </div>
        <h3>${item.originalFileName}</h3>
        <dl>
          <div>
            <dt>Day</dt>
            <dd>${item.campDay.label}</dd>
          </div>
          <div>
            <dt>Counselor</dt>
            <dd>${item.counselor.name}</dd>
          </div>
          <div>
            <dt>Status</dt>
            <dd>${formatStatus(item.status)}</dd>
          </div>
          <div>
            <dt>Uploaded</dt>
            <dd>${formatDateTime(item.uploadedAt)}</dd>
          </div>
          <div>
            <dt>Content</dt>
            <dd>${item.contentType}</dd>
          </div>
          <div>
            <dt>Size</dt>
            <dd>${formatBytes(item.sizeBytes)}</dd>
          </div>
        </dl>
        <p class="object-key">${item.objectKey}</p>
        <div class="tag-row">
          ${item.tags.map((tag) => `<span>${tag}</span>`).join('')}
        </div>
      </div>
    </article>
  `
}

function formatStatus(status) {
  return status
    .split('-')
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(' ')
}

function formatDateTime(value) {
  return new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  }).format(new Date(value))
}
