// 포토존 등록·설정에서 쓰는 선택지

/** 자주 쓰는 안내 태그와 아이콘 */
export const TAG_PRESETS: { label: string; icon: string }[] = [
  { label: '주차 가능', icon: 'local_parking' },
  { label: '야간 조명', icon: 'nightlight' },
  { label: '삼각대 가능', icon: 'photo_camera' },
  { label: '반려동물 동반', icon: 'pets' },
  { label: '휠체어 접근', icon: 'accessible' },
  { label: '유모차 가능', icon: 'child_friendly' },
  { label: '화장실 있음', icon: 'wc' },
  { label: '무료 입장', icon: 'money_off' },
  { label: '실내', icon: 'roofing' },
  { label: '노을 명소', icon: 'wb_twilight' },
]
export const MAX_TAGS = 6

export const tagIcon = (label: string) => TAG_PRESETS.find((p) => p.label === label)?.icon ?? 'sell'
