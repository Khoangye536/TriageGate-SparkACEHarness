import test from 'node:test'
import assert from 'node:assert/strict'
import {checkTicket} from '../src/index.mjs'
const check=(description,extra={})=>checkTicket({ticket_id:'X',customer_email:'demo@company.example',subject:'Payment question',description,account_tier:'Team',...extra},{category:'how-to',priority:'P3'},'spark')
test('multiple identical charges, equivalent expressions in both languages',()=>{
  for(const s of ['My account shows 2 matching withdrawals for one purchase.','There are two identical debits on the card.','I found duplicate transactions for this reservation.','Sao kê có hai khoản thu giống hệt nhau.','Có 2 giao dịch trùng nhau cho cùng đơn này.','My card was charged twice.']){
    const r=check(s)
    assert.deepEqual([r.priority,r.category,r.review,r.owner,r.missing],['P1','billing',true,'billing-ops',['order_id']],s)
  }
  assert.deepEqual(check('Two identical charges on one order.',{invoice_id:'INV-Z'}).missing,[])
})
test('negative controls, regular payments and negation scoped to the complaint',()=>{
  for(const s of ['How do I download receipts for two different payments?','There were no duplicate transactions on my account.','I was not charged twice. How do I update my settings?','Không bị trừ tiền hai lần. Cách bật thông báo?','Two identical emails were delivered.','There are two scheduled payments with different amounts.']){
    assert.notEqual(check(s).priority,'P1',s)
  }
  assert.equal(check('No duplicate charges last week, but today I was billed twice.').priority,'P1')
})
