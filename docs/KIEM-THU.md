# Đánh giá TriageGate 2.0

## Từ ECC đến thay đổi trong mã

Dự án lưu 25 tệp tham khảo của [affaan-m/ECC](https://github.com/affaan-m/ECC/tree/40de59afeb0e345d880c9847ee7e4abaf77a918e) ở dev/ecc, gồm 17 tài liệu quy trình, 5 quy tắc, 2 hướng dẫn lệnh và giấy phép. Danh sách cùng mã Git blob nằm trong sources.json. Chương trình kiểm tra đối chiếu các tệp sau khi chuẩn hóa xuống dòng. Không cài hook trên toàn máy. Quy trình phát triển áp dụng vào mã và phép thử, không có dịch vụ ECC chạy ngầm khi dùng ứng dụng.

| Việc kiểm tra | Cách áp dụng | Nơi xem |
| --- | --- | --- |
| Viết ca lỗi trước khi sửa | Kiểm tra câu phủ định, báo thu trùng và độ ổn định khi đổi cấu hình. Các phép thử mới đã tái hiện lỗi trước khi sửa. | tests/payments.test.mjs và tests/batch.test.mjs |
| Tách đề xuất AI và kết quả cuối | Kiểm tra dấu vết lời nhắc, phân tích lại phản hồi và đối chiếu với đáp án riêng. Chạy lại cả hai phiên bản quy tắc cũ. | tools/score.mjs, validation/frozen, validation/first-audit.json |
| Giới hạn chi phí suy luận | Dùng ít trường trong lời nhắc, ràng buộc định dạng, lưu lô thành công, thử lại có giới hạn và ngừng gọi mới nếu lỗi liên tục. | src/engine.mjs, src/harness.mjs và tests/scale.test.mjs |
| Kiểm tra nội dung đầu vào | Từ chối ID trùng, kiểm tra UTF-8, làm an toàn các ô có thể bị đọc như công thức, ghi nội dung bằng textContent. | src/io.mjs, src/review.html, tests/core.test.mjs |
| Kiểm tra trước khi công bố | Đối chiếu tệp tạm với dấu vết và danh sách ID trước khi chuyển thành kết quả chính thức. | src/report.mjs và node app.mjs verify |
| Kiểm tra mỗi lần sửa | Kiểm tra cú pháp, một số mẫu nguy hiểm, kiểm thử, độ bao phủ, dấu vết cũ và dữ liệu mẫu. | node check.mjs và validation/verification.json |

Kết quả trên Windows x64, Core i7-10610U, 8 luồng logic, RAM 7,69 GiB, Node 26.13.0 và Python 3.12.11. Cả 29 kiểm thử đều đạt. Độ bao phủ dòng 95,75%, nhánh 88,84%, hàm 93,88% cho app.mjs và các module .mjs trong src. Mức tối thiểu từng chỉ số là 80%. Các phép thử mô phỏng DOM và gọi cầu nối Python bằng tiến trình riêng. Chưa đo độ bao phủ Python, chưa xác nhận hiển thị trên nhiều trình duyệt và chưa thử trên GPU vật lý.

## Độ chính xác và dấu vết

Các bộ dưới đây là dữ liệu tổng hợp, có tiếng Việt và tiếng Anh. Hai cột đầu là nhãn Spark trước quy tắc. Cột cuối tính số dòng được chuyển cho người duyệt. Đáp án ưu tiên bộ 12 chỉ chấm 10 dòng có quy định mức, hai dòng còn lại kiểm tra dữ liệu thiếu. Các điểm sau sửa trên mẫu cũ chỉ đo khả năng tránh tái phát lỗi.

| Bộ | Ưu tiên Spark | Nhóm Spark | Ưu tiên cuối | Nhóm cuối | P1 tìm thấy | Cần duyệt |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Mẫu 12 | 9/10 | 7/12 | 10/10 | 12/12 | 3/3 | 11 |
| Phát triển 16 | 9/16 | 8/16 | 16/16 | 16/16 | 4/4 | 15 |
| Mở rộng 24, sau sửa | 18/24 | 13/24 | 24/24 | 24/24 | 5/5 | 19 |
| Kiểm tra 20, lần đầu | 8/20 | 11/20 | 19/20 | 19/20 | 3/4 | 20 |
| Cùng 20, chấm lại sau sửa | 8/20 | 11/20 | 20/20 | 20/20 | 4/4 | 20 |

* Từ viết tắt trong phản hồi làm độ chính xác ưu tiên trên mẫu 12 giảm xuống 3/10. Dùng tên nhóm đầy đủ cho kết quả 9/10 nên bản phát hành dùng tên đầy đủ. Xem hai biến thể codes và words trong validation/metrics.json.
* Bản đầu trên 24 dòng bỏ sót một gián đoạn dịch vụ tiếng Việt, tìm được 4/5 P1. Xem validation/before-hardening.json. Ở lần kiểm tra 20 dòng, phiên bản đã cố định trước khi chấm bỏ sót một ca có hai khoản ghi nợ giống nhau. Xem AUD-3023 trong validation/first-audit.json. Sau khi sửa, bộ 20 trở thành bộ kiểm thử hồi quy. Cần dữ liệu mới do đội hỗ trợ gắn nhãn trước khi suy rộng ra thực tế.
* Bộ quy tắc có thể chi phối hầu hết đầu ra trên mẫu. Dữ liệu hiện có chưa chứng minh Spark cải thiện điểm cuối so với quy tắc riêng. Tất cả P1 và các hành động nhạy cảm cần người xác minh. Không có đo lường số phút công việc tiết kiệm được.

## Thời gian và tải

| Phép đo | Quan sát |
| --- | --- |
| Mẫu HTML 12 dòng | 4 lô mới, 67,942 giây suy luận thành công, 0 lô dự phòng. Xem validation/run.json. |
| Kiểm tra máy 24 dòng | 4 lô mới, 60,960 giây suy luận, 73,228 giây toàn lượt. Xem validation/machine-check.json và machine-trace.json. |
| Thử thay đổi kích thước lô | 24 dòng trong một lời nhắc với ngữ cảnh 8.192 trên CPU 3 luồng, 43,114 giây tính từ khi bắt đầu xử lý lô đến sau kiểm tra tệp. Ưu tiên thô còn 9/24 và nhóm còn 6/24. Cấu hình máy lớn được mô phỏng khi chọn tham số. Xem validation/context-8192.json. |
| Đo tải quy tắc | 20.000 ID duy nhất tạo từ 16 mẫu lặp. Đọc chuỗi, xử lý, xuất và kiểm tra tệp trong 3,248 giây. RSS tiến trình Node cao nhất 488 MiB. Không chạy model hoặc đo thời gian trình duyệt. Xem validation/stress-20000.json. |

Các lần thử đo trong những khoảng khác nhau. Không dùng tỷ lệ thời gian để khẳng định tốc độ trên cấu hình khác. Bản mặc định giữ cùng cách chia lô trên mọi cấu hình. Thử nghiệm riêng bằng node tools/large-context.mjs dùng CPU ba luồng, cùng bộ 24 và ghi lại validation/context-8192.json. Dùng bản sao thư mục nếu muốn giữ nguyên bằng chứng.
