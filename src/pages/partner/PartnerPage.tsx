import { useState } from 'react'
import { getPartnerToken, setPartnerToken } from '../../services/storage.ts'
import PartnerLanding from './PartnerLanding.tsx'
import PartnerDashboard from './PartnerDashboard.tsx'

/** #/partner : 로그인 전에는 제휴 안내·로그인, 로그인 후에는 내 포토존 현장 관리 */
export default function PartnerPage() {
  const [token, setToken] = useState(getPartnerToken)
  const [notice, setNotice] = useState<string | null>(null)

  if (!token) {
    return (
      <PartnerLanding
        notice={notice}
        onLogin={(t) => {
          setPartnerToken(t)
          setNotice(null)
          setToken(t)
        }}
      />
    )
  }
  return (
    <PartnerDashboard
      onLogout={(message) => {
        setPartnerToken('')
        setNotice(message ?? null)
        setToken('')
      }}
    />
  )
}
