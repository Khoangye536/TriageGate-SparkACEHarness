import test from 'node:test'
import assert from 'node:assert/strict'
import {checkTicket} from '../src/index.mjs'
const ticket=(description,subject='Đề nghị hỗ trợ')=>checkTicket({ticket_id:'new',description,subject,account_tier:'Team',customer_email:'a@demo.example'},null)
test('service disruption phrasing in Vietnamese',()=>{
  const t=ticket('Cổng đặt hàng ngừng hoạt động, tất cả giao dịch đều thất bại.','Không vội')
  assert.equal(t.priority,'P1');assert.equal(t.conflict,true)
  assert.equal(ticket('Ứng dụng ngừng hoạt động trên điện thoại riêng của tôi.').priority,'P2')
  assert.equal(ticket('Hệ thống không bị lỗi. Làm sao đổi múi giờ?').priority,'P3')
})
test('duplicates and reversals require invoice evidence',()=>{
  assert.deepEqual(ticket('The same payment shows up twice in my transactions.').missing,['order_id'])
  assert.equal(ticket('There was no duplicate charge. How can I download a receipt?').priority,'P3')
})
test('inflected verbs and access recovery',()=>{
  assert.equal(ticket('Our app keeps crashing while attaching photos.').category,'bug')
  assert.equal(ticket('The password reset form is unavailable.').category,'auth-security')
  assert.equal(ticket('Where can I set the display language?').category,'how-to')
})
test('resolved language does not hide reoccurrence',()=>{
  assert.equal(ticket('Our service was restored yesterday but checkout is down again.').priority,'P1')
  assert.notEqual(ticket('No downtime. We would like dark mode.','ASAP').priority,'P1')
})

import {parseDevices} from '../src/index.mjs'
test('only preflighted devices with sufficient free VRAM',()=>{
  assert.equal(parseDevices('Available devices:\n  CUDA0: Test (12288 MiB, 9216 MiB free)'),9)
  assert.equal(parseDevices('Vulkan0: adapter (8192 MiB, 3750 MiB free)'),3)
  assert.equal(parseDevices('  (none)'),0)
  assert.equal(parseDevices('CUDA0: a\nCUDA1: b'),0)
  assert.equal(parseDevices('HIP0: no memory info'),0)
})
