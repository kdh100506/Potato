/**
 * 사진을 올리기 전에 크기를 줄인다 (긴 변 최대 1600px, JPEG 85%).
 * 휴대폰 사진(수 MB)도 수백 KB로 줄어서 빨리 올라가요.
 */
export async function resizeImage(file: File, maxSide = 1600): Promise<Blob> {
  if (!file.type.startsWith('image/')) throw new Error('사진 파일만 올릴 수 있어요.')
  const bitmap = await createImageBitmap(file)
  const scale = Math.min(1, maxSide / Math.max(bitmap.width, bitmap.height))
  const w = Math.round(bitmap.width * scale)
  const h = Math.round(bitmap.height * scale)
  const canvas = document.createElement('canvas')
  canvas.width = w
  canvas.height = h
  canvas.getContext('2d')!.drawImage(bitmap, 0, 0, w, h)
  bitmap.close()
  return new Promise((resolve, reject) =>
    canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error('사진을 처리하지 못했어요.'))), 'image/jpeg', 0.85),
  )
}
