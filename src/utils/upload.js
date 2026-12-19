/**
 * 统一图片上传与压缩工具
 *
 * 低带宽服务器优化：
 * - 原图超过 20MB 直接拦截，避免大图长时间占用内存与带宽
 * - 上传前压缩：最长边 1920px，JPEG 质量 0.82（超大图进一步降到 0.68），目标 ≤ 1.5MB
 * - 已小于 400KB 的图片、GIF 动图不重复压缩，避免二次压缩损伤画质或丢失动画
 * - 压缩后仍超过 5MB 时拦截，与后端 app.upload.max-image-bytes 保持一致
 * - 所有上传请求携带 Accept-Language，确保后端错误提示跟随当前语言
 *
 * @author AiKiFan
 */

import { getToken } from '@/utils/auth'
import { getApiBaseUrl, handleSessionInvalid } from '@/utils/request'
import { getLanguage, t } from '@/utils/i18n'

/** 原图选择上限：20MB */
export const MAX_SOURCE_BYTES = 20 * 1024 * 1024
/** 实际上传硬上限：5MB（与后端 spring.servlet.multipart.max-file-size 对齐） */
export const MAX_UPLOAD_BYTES = 5 * 1024 * 1024
/** 小于该体积且未超尺寸时跳过压缩 */
const SKIP_COMPRESS_BYTES = 400 * 1024
/** 压缩目标体积：1.5MB */
const TARGET_BYTES = 1.5 * 1024 * 1024
/** 最长边像素 */
const MAX_EDGE = 1920
/** 会话失效业务码，与 request.js 保持一致 */
const SESSION_INVALID_CODES = [401, 1005]

/**
 * 读取本地文件大小（字节）
 * @param {string} filePath 临时文件路径或 Blob URL
 * @returns {Promise<number>}
 */
export async function getLocalFileSize(filePath) {
  // #ifdef H5
  const response = await fetch(filePath)
  const blob = await response.blob()
  return blob.size
  // #endif
  // #ifndef H5
  return new Promise((resolve) => {
    uni.getFileInfo({
      filePath,
      success: (res) => resolve(res.size || 0),
      fail: () => resolve(0),
    })
  })
  // #endif
}

/**
 * H5 Canvas 压缩：按最长边等比缩放，优先输出 JPEG；含透明通道的 PNG 保留 PNG
 */
async function compressOnH5(filePath) {
  const response = await fetch(filePath)
  const originalBlob = await response.blob()
  if (originalBlob.size <= SKIP_COMPRESS_BYTES || originalBlob.type === 'image/gif') {
    return { filePath, file: originalBlob, size: originalBlob.size }
  }

  let bitmap
  try {
    // 优先按 EXIF 方向解码，避免手机竖拍照片压缩后旋转
    bitmap = await createImageBitmap(originalBlob, { imageOrientation: 'from-image' })
  } catch {
    bitmap = await createImageBitmap(originalBlob)
  }

  try {
    const scale = Math.min(1, MAX_EDGE / Math.max(bitmap.width, bitmap.height))
    if (scale === 1 && originalBlob.size <= TARGET_BYTES) {
      return { filePath, file: originalBlob, size: originalBlob.size }
    }

    const width = Math.max(1, Math.round(bitmap.width * scale))
    const height = Math.max(1, Math.round(bitmap.height * scale))
    const canvas = document.createElement('canvas')
    canvas.width = width
    canvas.height = height
    const ctx = canvas.getContext('2d')
    ctx.drawImage(bitmap, 0, 0, width, height)

    let keepPng = false
    if (originalBlob.type === 'image/png') {
      const pixels = ctx.getImageData(0, 0, width, height).data
      for (let i = 3; i < pixels.length; i += 4) {
        if (pixels[i] < 250) {
          keepPng = true
          break
        }
      }
    }

    const encode = (quality, targetWidth, targetHeight) => new Promise((resolve) => {
      let target = canvas
      if (targetWidth !== canvas.width || targetHeight !== canvas.height) {
        target = document.createElement('canvas')
        target.width = targetWidth
        target.height = targetHeight
        target.getContext('2d').drawImage(canvas, 0, 0, targetWidth, targetHeight)
      }
      target.toBlob(resolve, keepPng ? 'image/png' : 'image/jpeg', quality)
    })

    let compressed = await encode(0.82, width, height)
    if (!keepPng && compressed && compressed.size > TARGET_BYTES) {
      const smaller = await encode(0.68, Math.round(width * 0.8), Math.round(height * 0.8))
      if (smaller && smaller.size < compressed.size) compressed = smaller
    }

    if (!compressed || compressed.size >= originalBlob.size) {
      return { filePath, file: originalBlob, size: originalBlob.size }
    }
    return {
      filePath: URL.createObjectURL(compressed),
      file: compressed,
      size: compressed.size,
    }
  } finally {
    bitmap.close()
  }
}

/**
 * 小程序端压缩：调用 uni.compressImage，保留压缩后更小的文件
 */
async function compressOnMiniProgram(filePath, originalSize) {
  // #ifndef H5
  const isGif = /\.gif($|\?)/i.test(filePath)
  if (originalSize <= SKIP_COMPRESS_BYTES || isGif) {
    return { filePath, size: originalSize }
  }
  const compressedPath = await new Promise((resolve) => {
    uni.compressImage({
      src: filePath,
      quality: 80,
      success: (res) => resolve(res.tempFilePath),
      fail: () => resolve(filePath),
    })
  })
  const size = await getLocalFileSize(compressedPath)
  if (size > 0 && size < originalSize) {
    return { filePath: compressedPath, size }
  }
  // #endif
  return { filePath, size: originalSize }
}

/**
 * 上传前预处理：校验原图上限并压缩
 * @param {string} filePath 本地临时路径
 * @returns {Promise<{filePath:string, file?:Blob, size:number, revoke?:Function}>}
 */
export async function prepareImageUpload(filePath) {
  const originalSize = await getLocalFileSize(filePath)
  if (originalSize > MAX_SOURCE_BYTES) {
    throw new Error(t('common.sourceTooLarge'))
  }

  let prepared
  // #ifdef H5
  prepared = await compressOnH5(filePath)
  // #endif
  // #ifndef H5
  prepared = await compressOnMiniProgram(filePath, originalSize)
  // #endif

  if (prepared.size > MAX_UPLOAD_BYTES) {
    if (prepared.filePath !== filePath && prepared.filePath.startsWith('blob:')) {
      URL.revokeObjectURL(prepared.filePath)
    }
    throw new Error(t('common.uploadTooLarge'))
  }
  return prepared
}

/**
 * 统一上传图片
 * @param {string} filePath 本地临时路径
 * @param {object} [options]
 * @param {string} [options.url='/files/upload'] 上传接口路径（相对于 BASE_URL）
 * @returns {Promise<{url:string, originalName?:string, size?:number, compressedFilePath:string}>}
 */
export async function uploadImage(filePath, options = {}) {
  const { url = '/files/upload' } = options
  const prepared = await prepareImageUpload(filePath)
  const baseUrl = getApiBaseUrl()

  try {
    const data = await new Promise((resolve, reject) => {
      uni.uploadFile({
        url: `${baseUrl}${url}`,
        filePath: prepared.filePath,
        // #ifdef H5
        file: prepared.file,
        // #endif
        name: 'file',
        timeout: 60000,
        header: {
          'Accept-Language': getLanguage(),
          ...(getToken() ? { Authorization: `Bearer ${getToken()}` } : {}),
        },
        success(res) {
          try {
            const body = JSON.parse(res.data)
            if (body && body.code === 200) {
              resolve(body.data)
              return
            }
            if (body && SESSION_INVALID_CODES.includes(body.code)) {
              handleSessionInvalid()
            }
            reject(new Error((body && body.message) || t('common.uploadFailed')))
          } catch {
            reject(new Error(t('common.uploadFailed')))
          }
        },
        fail() {
          reject(new Error(t('common.networkError')))
        },
      })
    })
    return { ...data, compressedFilePath: prepared.filePath }
  } finally {
    if (prepared.filePath !== filePath && prepared.filePath.startsWith('blob:')) {
      URL.revokeObjectURL(prepared.filePath)
    }
  }
}
