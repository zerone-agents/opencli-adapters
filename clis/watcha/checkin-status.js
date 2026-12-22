import { cli, Strategy } from '@jackwener/opencli/registry'
import { checkinStatus } from './_checkin.js'

export default cli({
  site: 'watcha', name: 'checkin-status',
  browser: true, strategy: Strategy.UI, navigateBefore: false,
  columns: ['checkedIn', 'streakDays', 'balance', 'url'],
  description: '只读查询观猹今日签到状态、连续天数和瓜子余额，不执行签到。',
  access: 'read', domain: 'watcha.cn',
  func: checkinStatus,
})
