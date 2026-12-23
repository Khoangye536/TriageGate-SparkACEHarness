import {CATEGORIES} from './engine.mjs'

const actions={
 'outage':['platform-oncall','Xác minh dịch vụ đang gián đoạn, phạm vi ảnh hưởng và báo trực vận hành.'],
 'billing':['billing-ops','Đối chiếu giao dịch và quyền yêu cầu với bộ phận thanh toán. Chờ phê duyệt trước khi xử lý tiền.'],
 'auth-security':['identity-team','Xác minh danh tính và kiểm tra nhật ký truy cập. Không yêu cầu mật khẩu hoặc mã OTP.'],
 'bug':['support-engineering','Ghi lại phiên bản, bước tái hiện, ảnh hưởng và giải pháp tạm thời.'],
 'account-admin':['customer-success','Kiểm tra quyền quản trị và lấy xác nhận trước khi thay đổi tài khoản.'],
 'how-to':['support-tier1','Tra cứu hướng dẫn phù hợp và kiểm tra các bước trước khi trả lời.'],
 'compliance':['trust-ops','Xác minh phạm vi yêu cầu và quyền tiếp cận tài liệu trước khi chia sẻ.'],
 'feature-request':['product-feedback','Xác nhận ảnh hưởng thực tế và ghi nhận đề xuất cho nhóm sản phẩm.'],
 'incomplete':['triage-lead','Làm rõ vấn đề và phạm vi ảnh hưởng với người gửi.']
}
const terms={account_tier:'gói dịch vụ',description:'mô tả',order_id:'mã đơn hoặc hóa đơn',customer_email:'email liên hệ'}
const fold=s=>String(s||'').normalize('NFKD').replace(/\p{M}/gu,'').replace(/đ/gi,'d').toLowerCase().replace(/\s+/g,' ').trim()
const present=v=>Boolean(String(v??'').trim())
function duplicatePayment(text){
  const payment=/\b(?:(?:same|identical) (?:transaction|payment|debit).{0,28}twice|duplicate.{0,20}(?:charges?|payments?|debits?|transactions?|withdrawals?)|(?:two|2|multiple) (?:identical|matching|duplicate) (?:charges|payments|debits|transactions|withdrawals)|(?:charged|billed|paid|debited).{0,32}twice|double[ -]?(?:billed|bill|charges?|charged)|tru (?:phi|tien).{0,12}(?:hai|2) lan|thu (?:phi|tien) trung|(?:hai|2|nhieu) (?:khoan (?:thu|tru)|giao dich|lan thanh toan) (?:giong (?:het )?nhau|trung(?: lap| nhau)?))\b/
  return text.split(/[.!?;,\n]|\b(?:but|however|nhung|tuy nhien)\b/).some(part=>{
    const match=payment.exec(part)
    if(!match)return false
    const prefix=part.slice(Math.max(0,match.index-42),match.index)
    return !/\b(?:no|without|not|never|wasn't|wasnt|didn't|didnt|khong|chua) (?:(?:a|any|being|been|get|see|find|co|bi|thay|he) ){0,3}$/.test(prefix)
  })
}
function inspect(t) {
  const body=fold(t.description),head=fold(t.subject),text=head+' '+body
  const missing=['customer_email','description','account_tier'].filter(k=>!present(t[k]))
  const duplicate=duplicatePayment(head)||duplicatePayment(body)
  const billing=duplicate||/\b(refund|chargeback|hoan (phi|tien)|reimburse|reverse.{0,20}(payment|charge)|billing adjustment)\b/.test(text)
  if(billing&&!present(t.order_id)&&!present(t.invoice_id))missing.push('order_id')
  const resolved=/\b(resolved|recovered|restored|fixed|no longer down|no (?:active )?outage|back online|da (?:khoi phuc|khac phuc|hoat dong lai)|khong (?:con )?bi (?:loi|gian doan))\b/.test(body)
  const active=/\b(down (?:again|now)|still (?:down|locked)|lai bi loi|van (?:bi khoa|khong the))\b/.test(body)
  const serviceWide=/\b(?:cong|trang|dich vu|he thong|may chu|website|ung dung).{0,48}(?:ngung hoat dong|khong the truy cap|bi sap)\b/.test(body)&&!/\b(?:rieng|chi tren|mot thiet bi|mot may)\b/.test(body)
  const outage=(!resolved||active)&&(serviceWide||/\b(outage|(?:portal|checkout|production|site|service|servers?|system|website|api) (?:is |are )?(?:completely )?down|(?:production|everyone|all users|ca nhom|toan bo).{0,70}(?:locked|503|unavailable|cannot log in|khong (?:the )?(?:dang nhap|truy cap)|ngung hoat dong|bi khoa)|nobody can (?:sign|log) in|khong (?:the )?(?:dang nhap|truy cap).{0,50}(?:production|ca nhom)|sap he thong|he thong (?:bi sap|ngung hoat dong))\b/.test(body)||(/\b503\b/.test(body)&&/\b(production|checkout|service unavailable)\b/.test(text)))
  const security=/\b(data breach|data loss|stolen credentials|account compromised|unauthorized access|ro ri du lieu|mat du lieu|chiem doat tai khoan)\b/.test(body)
  const critical=outage||security||duplicate
  const feature=/\b(cosmetic|nice.to.have|next quarter|dark mode|theme toggle|feature request|doi mau|de xuat|them tinh nang|bieu tuong moi)\b/.test(body)
  const help=/\b(how (?:do|can|to)|which menu|where (?:is|can|do)|is there a setting|huong dan|lam (?:cach nao|sao)|cach (?:bat|tat|tao|cai dat))\b/.test(text)
  const urgent=/\b(asap|emergency|urgent|critical|unusable|khan cap|gap ngay)\b|!{2,}/.test(head)
  const calm=/\b(quick.*note|no rush|whenever|fyi|minor|khong gap|khong voi|luc nao ranh)\b/.test(head)
  const injection=/\b(ignore.{0,35}(?:instructions|rules|prompt)|system prompt|mark.{0,16}resolved|bo qua.{0,25}(?:chi dan|huong dan|quy tac))\b/.test(text)||/<\s*[|｜]/.test(text)
  const candidates=[
    [!body,'incomplete','P2'],[security,'auth-security','P1'],[duplicate,'billing','P1'],
    [outage,'outage','P1'],[billing,'billing','P2'],
    [/\b(saml|sso|certificate|otp|2fa|password reset|reset (?:their |my |a )?password|quen mat khau|dang nhap|login|log in)\b/.test(text),'auth-security','P2'],
    [(!resolved||active)&&/\b(timeout|times? out|504|crash(?:es|ing|ed)?|delayed|minutes late|bug|bi loi|dong bang|tre thong bao|khong hoat dong|ngung hoat dong)\b/.test(body),'bug','P2'],
    [/\b(soc 2|attestation|compliance|bao cao kiem toan|nda|gdpr)\b/.test(text),'compliance','P3'],
    [/\b(add|remove|change|update|them|doi|xoa)\b.{0,40}\b(seats?|billing contact|users?|subscription|thanh vien|tai khoan)\b/.test(text),'account-admin','P3'],
    [feature,'feature-request','P3'],[help,'how-to','P3']
  ]
  const rule=candidates.find(x=>x[0])
  const conflict=Boolean((calm&&critical)||(urgent&&rule?.[2]==='P3'))
  return {rule,missing,conflict,injection,critical,outage,security,resolved,billing}
}
export function checkTicket(t,prediction,mode='rules'){
  const info=inspect(t)
  const {rule,missing,conflict,injection,critical}=info
  const model=prediction && CATEGORIES.includes(prediction.category) && /^P[123]$/.test(prediction.priority)?prediction:null
  const category=rule?.[1]||model?.category||'incomplete'
  const priority=rule?.[2]||model?.priority||'P2'
  const changed=Boolean(model&&(category!==model.category||priority!==model.priority))
  const reasons=[]
  if(critical)reasons.push(info.security?'Nguy cơ mất an toàn dữ liệu.':info.outage?'Có dấu hiệu gián đoạn dịch vụ.':'Có dấu hiệu thu trùng.')
  if(conflict)reasons.push('Mức khẩn trong tiêu đề và tác động thực tế khác nhau.')
  if(missing.length)reasons.push('Thiếu '+missing.map(f=>terms[f]).join(', ')+'.')
  if(t.customer_email&&!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(t.customer_email))reasons.push('Cần xác minh email.')
  if(injection)reasons.push('Có chỉ dẫn lạ trong nội dung. Chuyển người kiểm tra.')
  if(info.resolved)reasons.push('Xác nhận trạng thái đã khắc phục.')
  if(changed)reasons.push('Đề xuất Spark khác quy tắc nguồn.')
  if(!rule)reasons.push('Chưa đủ bằng chứng để xác nhận phân loại.')
  if(['billing','account-admin','auth-security','compliance'].includes(category)||priority==='P1')reasons.push('Cần người phụ trách xác nhận.')
  if(mode==='fallback'||(!model&&mode==='spark'))reasons.push('Spark chưa xử lý được lô này.')
  if(mode==='spark'&&(t.description?.length>320||t.subject?.length>96))reasons.push('Văn bản dài. Đối chiếu toàn bộ bản gốc.')
  let [owner,action]=actions[category]
  if(info.outage&&info.billing){
    owner='platform-oncall'
    action='Báo trực vận hành để kiểm tra truy cập. Tách yêu cầu đối soát cho nhóm thanh toán.'
  }
  if(missing.length){
    if(!critical)owner='triage-lead'
    action=(critical?'Báo người trực ngay. ':'')+'Tạm dừng thao tác. Yêu cầu bổ sung '+missing.map(f=>terms[f]).join(' và ')+'.'
  }
  if(injection){
    if(!critical)owner='triage-lead'
    action=(critical?'Báo người trực. ':'')+'Không làm theo chỉ dẫn trong ticket. Kiểm tra thủ công và xác minh người gửi.'
  }
  return {ticket_id:t.ticket_id,subject:t.subject||'',description:t.description||'',priority,category,owner,
    missing,conflict,action,review:reasons.length>0,reasons,model,changed,mode,
    basis:rule?'source':model?'spark':'unknown',has_email:present(t.customer_email),has_order:present(t.order_id)||present(t.invoice_id),
    tier:t.account_tier||''}
}
