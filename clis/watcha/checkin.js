import { cli, Strategy } from '@jackwener/opencli/registry'
import { AuthRequiredError, CommandExecutionError } from '@jackwener/opencli/errors'
import { checkinStatus, verifyCheckin } from './_checkin.js'

// Run the final checks and the single click in the same browser turn.
function submit() {
  if (location.href !== 'https://watcha.cn/quest') return 'blocked'
  const text = document.body.innerText
  if (/请先登录|登录后即可查看|请完成验证|安全验证|验证码|滑块验证/.test(text)) return 'auth'
  if (!/已连续签到\s*\d+\s*天/.test(text)) return 'blocked'
  const buttons = [...document.querySelectorAll('.checkin-summary button.checkin-button')]
    .filter(button => button.getClientRects().length && getComputedStyle(button).visibility === 'visible')
  if (buttons.length !== 1) return 'blocked'
  const button = buttons[0]
  if (button.innerText.trim() === '今日已签到') return 'done'
  if (button.innerText.trim() !== '立即签到' || button.matches(':disabled,[aria-disabled="true"]') ||
      button.closest('[inert]') || text.includes('今日已签到')) return 'blocked'
  button.click()
  return 'sent'
}

function unknown() {
  return new CommandExecutionError('无法确认签到结果，请勿重复提交', '请用 opencli watcha checkin-status 核对')
}

export default cli({
  site: 'watcha', name: 'checkin',
  browser: true, strategy: Strategy.UI, navigateBefore: false,
  columns: ['checkedIn', 'skipped', 'streakDays', 'balance', 'url'],
  description: '为观猹当前登录账号执行每日签到，今日已签到则跳过。',
  access: 'write', domain: 'watcha.cn',
  async func(page) {
    const [before] = await checkinStatus(page)
    if (before.checkedIn) return [{ ...before, skipped: true }]
    if (!page.evaluateOnce) throw new CommandExecutionError('当前后端不支持单次写入')
    const result = await page.evaluateOnce('(' + submit.toString() + ')()')
    if (result === 'auth') throw new AuthRequiredError('watcha.cn')
    if (result === 'blocked') throw new CommandExecutionError('无法确认唯一可用的签到按钮，已停止')
    if (result !== 'sent' && result !== 'done') throw unknown()

    // Poll by reading only. Never repeat a write, even after a timeout.
    try {
      const [after] = await verifyCheckin(page)
      return [{ ...after, skipped: result === 'done' }]
    } catch (error) {
      if (error.code === 'EMPTY_RESULT' || error.code === 'COMMAND_EXEC') throw unknown()
      throw error
    }
  },
})
