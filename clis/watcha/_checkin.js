import { read, readCurrent } from './_shared.js'

function snapshot() {
  const s = document.body.innerText
  const days = s.match(/已连续签到\s*(\d+)\s*天/)
  if (!days) return s.includes('加载中') ? [] : /登录后即可查看|请先登录/.test(s) ? 'login' : null
  const status = s.match(/^(今日已签到|立即签到)$/m)
  if (!status) return null
  const balance = s.match(/^([\d,]+)\s*瓜子$/m)?.[1]
  return [{ checkedIn: status[1] === '今日已签到', streakDays: Number(days[1]),
    balance: balance ? Number(balance.replaceAll(',', '')) : undefined }]
}

export function checkinStatus(page) {
  return read(page, '/quest', () => page.evaluate(snapshot))
}

export function verifyCheckin(page) {
  return readCurrent(page, '/quest', async () => {
    const rows = await page.evaluate(snapshot)
    return Array.isArray(rows) && !rows[0]?.checkedIn ? [] : rows
  })
}
