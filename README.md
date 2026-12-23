# TriageGate 2.0 cho Windows x64

TriageGate đọc yêu cầu hỗ trợ, gợi ý mức ưu tiên P1–P3, nhóm tiếp nhận và hành động tiếp theo. Trưởng ca xem nội dung gốc bên cạnh dự đoán Spark và lý do cần kiểm tra. Phần mềm không liên hệ khách hàng, hoàn tiền, mở khóa tài khoản hay tự đóng yêu cầu.

## Dùng ngay

1. Giải nén toàn bộ ZIP vào một thư mục mới có quyền ghi. Giữ nguyên bản cũ để có thể quay lại.
2. Mở **Xem-mau.html** để xem một lần chạy Spark đã lưu. Nhấn **Khẩn cấp · P1**, chọn TKT-1012 và xem lý do báo trực. Bộ lọc chỉ hiển thị các yêu cầu phù hợp. Nút xuất CSV lấy toàn bộ các trang đang lọc.
3. Trên máy đã có model và ZIP llama.cpp trong Downloads, chạy **Chuan-bi.cmd** một lần trong thư mục vừa giải nén. Sau đó chạy **Kiem-tra-may.cmd** để thử 24 yêu cầu mẫu bằng Spark thật. Chờ tới khi bước cuối hiện PASS, REVIEW hoặc FAIL.
4. Mở **TriageGate.cmd**. Chọn 2 để suy luận mới trên bộ 12 mẫu hoặc kéo tệp CSV, JSON, JSONL vào biểu tượng này để xử lý dữ liệu. Cửa sổ kết quả mở trong trình duyệt mặc định.
5. Chọn **Chờ kiểm tra**, đọc các dòng cần duyệt rồi đánh dấu đã xem. Trạng thái đã xem chỉ lưu trong trình duyệt nếu trình duyệt cho phép. Xuất CSV trước khi đóng để lưu danh sách đã xem. Dấu này không thay thế quyết định của trưởng ca.

## Phần mềm và nguồn tệp cho máy mới

* Node.js từ 24.11 và Python từ 3.12 trên PATH. Bản thử dùng Node 26.13.0 và Python 3.12.11. Không cần cài gói npm hay pip. Chỉ xem mẫu HTML thì không cần hai chương trình này.
* Đặt [Spark-X2.6-1.7B-Q4_K_M.gguf](https://huggingface.co/XHToken/Spark-X2.6-1.7B-GGUF/blob/6173371e7265619b7728626fe2259f5d6f3a048d/Spark-X2.6-1.7B-Q4_K_M.gguf) trong thư mục Downloads của người dùng. Tệp nặng 1.65 GiB. Có thể đặt biến môi trường SPARK_MODEL tới đường dẫn tuyệt đối của tệp ở ổ đĩa khác.
* Đặt **llama-b13368-bin-win-cpu-x64.zip** từ [llama.cpp b13368](https://github.com/ggml-org/llama.cpp/releases/tag/b13368) trong Downloads hoặc cạnh Chuan-bi.cmd. Tập lệnh kiểm tra SHA-256 rồi giải nén phần cần thiết vào runtime. Gói ứng dụng không chứa hai tệp lớn và không tự tải thêm.
* Với bộ chạy GPU tương thích, trỏ SPARK_BIN đến llama-completion.exe của bộ đó, giữ các DLL cạnh tệp chạy. Chỉ dùng bản đã kiểm tra nguồn. SPARK_BIN tùy chỉnh bỏ qua bước xác minh ZIP CPU. SPARK_PYTHON có thể trỏ đến python.exe. Trên máy này mới thử trực tiếp bản CPU.

## Dữ liệu

Dùng UTF-8. Mỗi dòng CSV ứng với một yêu cầu, dòng đầu có tên cột. Với JSON hãy dùng mảng đối tượng. Với JSONL mỗi dòng là một đối tượng. Xem data/validation.json và data/vi-du.csv.

| Cột | Cách dùng |
| --- | --- |
| ticket_id | Bắt buộc, duy nhất, dài tối đa 96 ký tự. Bắt đầu bằng chữ hoặc số. Cho phép thêm dấu gạch dưới, chấm, hai chấm, gạch chéo và gạch ngang. |
| subject, description | Tiêu đề và mô tả. Thiếu mô tả sẽ chuyển duyệt. |
| customer_email, account_tier | Email và gói dịch vụ. Thiếu thông tin sẽ chuyển duyệt. |
| order_id, invoice_id | Cho phép một trong hai khi yêu cầu đối soát giao dịch. |
| created_at | Thời điểm tạo dạng chuỗi, có thể bỏ trống. |

Giới hạn mỗi tệp là 20.000 dòng dữ liệu và 32 MiB. Mô tả tối đa 16.000 đơn vị UTF-16. Các trường chuỗi còn lại tối đa 512, trừ giới hạn riêng của mã yêu cầu. Spark nhận tiêu đề và mô tả đã rút gọn ở mức 96 và 320 ký tự UTF-16. Bộ quy tắc đọc toàn bộ nội dung. Hàm che email trong lời nhắc không bảo đảm ẩn mọi thông tin cá nhân.

## Vận hành

Chạy tại thư mục chứa app.mjs. Có thể đổi đường dẫn sau --base để đặt kết quả và bộ nhớ đệm trên ổ còn nhiều dung lượng.

```powershell
node app.mjs doctor --engine spark
node app.mjs run data/vi-du.csv --engine auto --open
node app.mjs run data/validation.json --engine spark --device cpu --profile light
node app.mjs run data/extended.json --engine rules
node app.mjs verify
node app.mjs replay
node check.mjs
```

* **auto** thử Spark, chuyển các lô lỗi sang quy tắc và gắn cờ cần duyệt. Sau hai lô lỗi liên tiếp, chương trình ngừng gọi mới trong phiên đó. Dòng thông báo trên bảng cho biết khi nào có kết quả dự phòng.
* **spark** yêu cầu kết quả Spark. Nếu khởi tạo lỗi hoặc lô vẫn lỗi sau lần thử lại bằng CPU, chương trình dừng. Chạy lại cùng lệnh và cùng thư mục để sử dụng các lô hợp lệ. Dùng **--fresh** khi cần tính mới tất cả các lô. **replay** chỉ phát lại mẫu đã lưu.
* **rules** dùng quy tắc. Có thể chạy khi máy chưa có model. Số liệu đo tải ở chế độ này không thể dùng để dự tính tốc độ AI.
* Mỗi thư mục kết quả dùng một khóa. Nếu vừa bị ngắt, đợi tiến trình cũ kết thúc trước khi chạy lại. Giữ cùng dữ liệu, cấu hình và bộ chạy để tận dụng bộ nhớ đệm. Khi thay đổi, chương trình có thể tính lại một số lô.
* **runs** lưu từng phiên riêng. Mỗi phiên gồm review.html, queue.csv, trace.json và run.json. Bảng và CSV có thể chứa dữ liệu khách hàng. Chỉ giao cho người được phép xem. Công cụ verify kiểm tra số lượng, ID, giá trị và ba mã SHA-256 trước khi công bố kết quả. Đây là kiểm tra tính nhất quán của tệp, không phải xác minh tính đúng đắn của mọi quyết định.
* Bộ nhớ đệm nằm trong state/cache. Khi ứng dụng dừng, có thể chuyển các thư mục kết quả cũ và bộ nhớ đệm sang kho lưu trữ riêng. Nếu bị ngắt đột ngột, kiểm tra cả thư mục tạm job-* và .working-* vì có thể còn dữ liệu. Không đồng bộ runs hay state lên kho công khai.

## Tài liệu & Minh họa (Demo Walkthrough)

* **[Bài nộp chính thức HER Hack-Astron #10 (HF Discussion Final)](docs/HF-DISCUSSION-FINAL.md)** — Bao gồm đầy đủ 6 ảnh minh họa từng bước (`Input → Spark × SparkACEHarness → Artifact → Verification`), bảng benchmark 4 bộ dữ liệu (72 yêu cầu) và báo cáo giới hạn trung thực.
* **Bộ 6 ảnh minh họa trực quan (`docs/walkthrough/`):**
  1. [01-input-tickets.png](docs/walkthrough/01-input-tickets.png) — Dữ liệu đầu vào `data/sample_tickets.json` (`TKT-1001`, `TKT-1009`, `TKT-1011`, `TKT-1012`)
  2. [02-spark-harness-trace.png](docs/walkthrough/02-spark-harness-trace.png) — Dấu vết `SparkACEHarness v0.1.0` (`StructuredSkillExecutor`), `bridge/operations.json`, SHA-256 model & đề xuất gốc `billing P1` của Spark
  3. [03-artifact-tkt1001-review.png](docs/walkthrough/03-artifact-tkt1001-review.png) — Giao diện `validation/review.html` thực tế: `TKT-1001` được chuyển sang `outage P1` / `platform-oncall`
  4. [04-artifact-p1-conflict-tkt1012.png](docs/walkthrough/04-artifact-p1-conflict-tkt1012.png) — Bộ lọc **Khẩn cấp · P1** & cảnh báo mâu thuẫn mức độ trên `TKT-1012`
  5. [05-artifact-edge-cases-csv.png](docs/walkthrough/05-artifact-edge-cases-csv.png) — Ca thiếu thông tin (`TKT-1009`), hạ mức cảnh báo ảo (`TKT-1011`) & xem trước `validation/queue.csv`
  6. [06-verification-and-tests.png](docs/walkthrough/06-verification-and-tests.png) — Kết quả `node app.mjs verify validation`, `29/29` kiểm thử đạt & báo cáo kiểm toán lần đầu `19/20` (`validation/first-audit.json`)
* [Chọn cấu hình và xử lý sự cố](docs/VAN-HANH.md)
* [Quy trình phát triển ECC và kết quả kiểm thử](docs/KIEM-THU.md)
* [Bản nháp tiếng Anh gốc](docs/HF-SUBMISSION-DRAFT.md)
* [Kịch bản minh họa](docs/DEMO-WALKTHROUGH-SCRIPT.md)

![TriageGate 2.0 Offline Review UI — TKT-1001](docs/walkthrough/03-artifact-tkt1001-review.png)
