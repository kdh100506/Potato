import { useState } from 'react'
import type { FormEvent } from 'react'
import { masterApi } from '../../services/api.ts'
import type { MasterPlace } from '../../types/index.ts'
import { fmtDate } from '../../utils/format.ts'
import ZoneCard from '../../components/ZoneCard.tsx'
import AddPlaceModal from './AddPlaceModal.tsx'
import PlaceInfoEditor from '../../components/PlaceInfoEditor.tsx'
import { categoryOf } from '../../utils/categories.ts'
import { confirmDialog } from '../../services/dialog.ts'
import { Badge, Button, Callout, Card, EmptyState, Icon, IconBox, ListRow, Loading, Modal, Split, TextField } from '../../components/ui/index.ts'

type Props = { places: MasterPlace[] | null; error: string | null; onChange: () => void }

/** 서비스 관리자: 제휴 관광지 목록 · 관리자 권한 주기/회수 · 제휴 중지 */
export default function PlacesTab({ places, error, onChange }: Props) {
  const [openId, setOpenId] = useState<string | null>(null)
  const [adding, setAdding] = useState(false)
  const [notice, setNotice] = useState<string | null>(null)

  if (error) return <Callout tone="error">{error}</Callout>
  if (!places) return <Loading variant="card" />

  const open = places.find((p) => p.id === openId)

  return (
    <>
      {notice && (
        <Callout tone="success" icon="check_circle">
          {notice}
        </Callout>
      )}
      <Split
        asideFirst
        aside={
          open ? (
            <PlaceDetail key={open.id} place={open} onChange={onChange} onClose={() => setOpenId(null)} />
          ) : (
            <div className="desktop-only">
              <Card>
                <EmptyState icon="touch_app" title="관광지를 골라 주세요" description="왼쪽 목록에서 관광지를 누르면 정보 수정, 관리자 권한, 포토존을 여기서 관리할 수 있어요." />
              </Card>
            </div>
          )
        }
      >
        <Card
          flush
          title={`제휴 관광지 ${places.length}곳`}
          right={
            <Button size="sm" variant="grey" className="add-btn" onClick={() => setAdding(true)}>
              <Icon name="add" size={18} />
              관광지 추가
            </Button>
          }
        >
          {places.map((p) => {
            const waiting = p.zones.reduce((n, z) => n + z.waitingCount, 0)
            return (
              <ListRow
                key={p.id}
                selected={p.id === openId}
                onClick={() => {
                  setOpenId(p.id)
                  if (window.innerWidth < 1024) window.scrollTo({ top: 0, behavior: 'smooth' })
                }}
                left={<IconBox icon={categoryOf(p.category).icon} grey={!p.active} />}
                title={p.name}
                description={`${p.region} · 포토존 ${p.zones.length}곳 · 대기 ${waiting}팀 · 관리자 ${p.admins.filter((a) => a.placeRole === 'admin').length}명 · 직원 ${p.admins.filter((a) => a.placeRole === 'staff').length}명`}
                right={!p.active ? <Badge tone="grey">중지</Badge> : p.admins.length === 0 ? <Badge tone="orange">관리자 없음</Badge> : null}
              />
            )
          })}
          {places.length === 0 && <EmptyState title="제휴 관광지가 없어요" />}
        </Card>
      </Split>
      {adding && (
        <AddPlaceModal
          onClose={() => setAdding(false)}
          onCreated={(placeId, message) => {
            setAdding(false)
            setNotice(message)
            setOpenId(placeId)
            onChange()
          }}
        />
      )}
    </>
  )
}

function PlaceDetail({ place: p, onChange, onClose }: { place: MasterPlace; onChange: () => void; onClose: () => void }) {
  const [username, setUsername] = useState('')
  const [editing, setEditing] = useState(false)
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState<{ tone: 'error' | 'success'; text: string } | null>(null)

  async function run(fn: () => Promise<string | void>) {
    setBusy(true)
    setMessage(null)
    try {
      const text = await fn()
      if (text) setMessage({ tone: 'success', text })
      onChange()
    } catch (err) {
      setMessage({ tone: 'error', text: (err as Error).message })
    } finally {
      setBusy(false)
    }
  }

  function addAdmin(e: FormEvent) {
    e.preventDefault()
    run(async () => {
      const { admin } = await masterApi.addAdmin(p.id, username)
      setUsername('')
      return `${admin.name}(@${admin.username})에게 관리자 권한을 줬어요.`
    })
  }

  const toggleActive = async () => {
    if (
      p.active &&
      !(await confirmDialog({
        title: `${p.name} 제휴를 중지할까요?`,
        message: '이 관광지의 포토존이 사용자에게 보이지 않고, 관리자도 관리 화면을 쓸 수 없어요. 나중에 다시 재개할 수 있어요.',
        confirmText: '제휴 중지',
        danger: true,
      }))
    )
      return
    run(() => masterApi.setActive(p.id, !p.active).then(() => (p.active ? '제휴를 중지했어요.' : '제휴를 다시 시작했어요.')))
  }

  return (
    <>
      {editing && (
        <Modal title="관광지 정보 수정" onClose={() => setEditing(false)}>
          <PlaceInfoEditor
            initial={{
              name: p.name,
              region: p.region,
              category: p.category,
              location: p.location,
              address: p.address,
              contactName: p.contactName,
              contactPhone: p.contactPhone,
              contactEmail: p.contactEmail,
            }}
            onCancel={() => setEditing(false)}
            onSave={async (info) => {
              await masterApi.updatePlace(p.id, info)
              setEditing(false)
              setMessage({ tone: 'success', text: '관광지 정보를 저장했어요.' })
              onChange()
            }}
          />
        </Modal>
      )}
      <Card>
        <div className="detail-head">
          <IconBox icon="account_balance" grey={!p.active} />
          <div className="detail-title">
            <h2>{p.name}</h2>
            <Badge tone={p.active ? 'green' : 'grey'}>{p.active ? '제휴 중' : '제휴 중지'}</Badge>
          </div>
          <button type="button" className="icon-btn" aria-label="닫기" onClick={onClose}>
            <Icon name="close" />
          </button>
        </div>
        <dl className="kv">
          <dt>종류</dt>
          <dd>{categoryOf(p.category).label}</dd>
          <dt>주소</dt>
          <dd>
            {p.region} · {p.address}
          </dd>
          <dt>담당자</dt>
          <dd>{p.contactName ? `${p.contactName} · ${p.contactPhone}` : '-'}</dd>
          {p.contactEmail && (
            <>
              <dt>이메일</dt>
              <dd>{p.contactEmail}</dd>
            </>
          )}
          <dt>제휴일</dt>
          <dd>{fmtDate(p.createdAt)}</dd>
        </dl>
        <div className="btn-row">
          <Button variant="secondary" size="md" onClick={() => setEditing(true)}>
            <Icon name="edit" size={18} />
            정보 수정
          </Button>
          <Button variant={p.active ? 'grey' : 'secondary'} size="md" onClick={toggleActive}>
            <Icon name={p.active ? 'pause_circle' : 'play_circle'} size={18} />
            {p.active ? '제휴 중지' : '제휴 재개'}
          </Button>
        </div>
      </Card>
      {message && <Callout tone={message.tone}>{message.text}</Callout>}

      <Card flush title="관광지 계정">
        {p.admins.map((a) => (
          <ListRow
            key={a.id}
            left={<IconBox icon={a.placeRole === 'admin' ? 'shield_person' : 'badge'} grey />}
            title={
              <span className="row-title-badge">
                {a.name}
                <Badge tone={a.placeRole === 'admin' ? 'blue' : 'grey'}>{a.placeRole === 'admin' ? '관리자' : '직원'}</Badge>
              </span>
            }
            description={`@${a.username}`}
            right={
              <Button
                size="sm"
                variant="danger"
                onClick={async () => {
                  const ok = await confirmDialog({
                    title: `${a.placeRole === 'admin' ? '관리자' : '직원'} 권한을 회수할까요?`,
                    message: `${a.name}(@${a.username}) 계정은 이 관광지를 더 이상 관리할 수 없어요.`,
                    confirmText: '회수',
                    danger: true,
                  })
                  if (!ok) return
                  run(() => masterApi.removeAdmin(p.id, a.id).then(() => `@${a.username}의 권한을 회수했어요.`))
                }}
              >
                회수
              </Button>
            }
          />
        ))}
        {!p.admins.some((a) => a.placeRole === 'admin') && (
          <div style={{ padding: '0 12px 8px' }}>
            <Callout tone="warn" icon="person_off">
              아직 관리자 계정이 없어요. 관광지 담당자의 아이디로 권한을 주세요.
            </Callout>
          </div>
        )}
        <form className="inline-form" style={{ padding: '12px 12px 8px' }} onSubmit={addAdmin}>
          <TextField aria-label="권한을 줄 계정 아이디" placeholder="계정 아이디" value={username} onChange={(e) => setUsername(e.target.value.toLowerCase().trim())} autoCapitalize="none" />
          <Button type="submit" variant="secondary" size="md" loading={busy} disabled={!username}>
            관리자로 추가
          </Button>
        </form>
      </Card>

      <Card flush title={`포토존 ${p.zones.length}곳`}>
        {p.zones.map((z) => (
          <ZoneCard key={z.id} zone={z} href={`#/zone/${z.id}`} />
        ))}
        {p.zones.length === 0 && <EmptyState icon="add_a_photo" title="아직 등록한 포토존이 없어요" />}
      </Card>

      <Card title="관광지 삭제" className="danger-zone">
        <p className="muted small-text">포토존·예약 기록·후기가 모두 지워지고, 관리자 권한도 회수돼요. 진행 중인 예약이 있으면 지울 수 없어요.</p>
        <Button
          variant="danger"
          size="md"
          onClick={async () => {
            const ok = await confirmDialog({
              title: `'${p.name}' 관광지를 지울까요?`,
              message: '포토존·예약 기록·후기가 모두 지워지고, 관리자 권한도 회수돼요. 되돌릴 수 없어요.',
              confirmText: '관광지 지우기',
              danger: true,
            })
            if (!ok) return
            run(async () => {
              await masterApi.deletePlace(p.id)
              onClose()
            })
          }}
        >
          이 관광지 지우기
        </Button>
      </Card>
    </>
  )
}
