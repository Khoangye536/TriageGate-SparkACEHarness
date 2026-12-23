# Chọn cấu hình và xử lý sự cố

Chạy **Kiem-tra-may.cmd** sau khi chuẩn bị bộ chạy hoặc khi đổi máy, driver hay thiết bị. Lệnh này gọi hai bước, kiểm tra mã cùng dữ liệu đã lưu rồi suy luận mới trên 24 yêu cầu giả lập. Kết quả nằm trong machine-check.json ngay cạnh review.html của phiên đó. Chỉ số inference_ms đo tổng thời gian các lần suy luận thành công. wall_ms đo cả khởi tạo, kiểm tra model và xuất kết quả.

| Trạng thái | Ý nghĩa và hành động |
| --- | --- |
| PASS | Đã xuất và kiểm tra đủ 24 dòng. Điểm nhãn của Spark đạt mốc CPU tham chiếu và quy tắc khớp đáp án mẫu. Vẫn phải duyệt các yêu cầu nhạy cảm. |
| REVIEW | Có thử lại, hạ cấu hình hoặc điểm Spark thấp hơn mốc. So sánh với lần chạy CPU ở cấu hình light trước khi nhận dữ liệu thực tế. |
| FAIL | Khởi tạo, kiểm tra mã, suy luận, tệp hoặc kết quả cuối chưa đạt. Xem lỗi đầu tiên trong cửa sổ lệnh. |

## Máy nhiều RAM và nhiều lõi

Mặc định chương trình chọn mức tại lúc bắt đầu, căn cứ vào số luồng khả dụng và RAM còn trống. Dung lượng dưới đây dùng GiB. Việc chỉ định thủ công một mức cao hơn khả năng hiện tại sẽ bị giới hạn. Chương trình xử lý tuần tự từng lô để tránh nạp nhiều bản model cùng lúc.

| Mức | Điều kiện | Trần luồng CPU | Cửa sổ ngữ cảnh | Số yêu cầu mặc định / trần thử nghiệm | Thời hạn mỗi lần thử |
| --- | --- | ---: | ---: | ---: | ---: |
| light | Dưới 10 tổng, dưới 3 trống hoặc dưới 4 luồng | 3 | 2.048 | 6 / 6 | 480 giây |
| balanced | Từ 10 tổng, 3 trống và 4 luồng, chưa đủ power | 8 | 4.096 | 6 / 14 | 640 giây |
| power | Ít nhất 23 tổng, 10 trống và 10 luồng | 24 | 8.192 | 6 / 28 | 900 giây |

Mức mặc định dùng khoảng 55% số luồng khả dụng, tối thiểu một luồng và áp dụng trần ở bảng trên. Dùng --threads để giảm tải. Máy có tổng RAM dưới 4 GiB hoặc dưới 0,45 GiB trống sẽ không khởi tạo Spark. Đây là ngưỡng từ chối chạy, chưa phải mức RAM bảo đảm chạy tốt. Tắt ứng dụng nặng nếu máy phải dùng bộ nhớ ảo.

Cấu hình power tăng tài nguyên giải mã. Cách chia lời nhắc mặc định vẫn giống light. Từng lô có thể ít hơn 6 yêu cầu vì độ dài văn bản. Chỉ thử --batch lớn hơn 6 với dữ liệu mẫu rồi đo lại, vì lô dài đã làm giảm chất lượng đề xuất của Spark.

```powershell
node tools/qualify.mjs --profile light --device cpu
node tools/qualify.mjs --profile power --device auto
node tools/qualify.mjs --profile power --device gpu --batch 12
node tools/benchmark.mjs 20000
```

Hai lệnh giữa cần cấu hình phù hợp để đo đúng thiết bị mong muốn. Lệnh cuối tạo dữ liệu tạm và đo chế độ quy tắc, ghi lại tệp đo cùng tên trong validation. Sao lưu kết quả cũ nếu muốn so sánh.

## GPU

Bản ZIP llama.cpp mặc định chạy CPU. Khi dùng SPARK_BIN tương thích, chương trình đọc danh sách thiết bị. Nếu nhận đúng một GPU có ít nhất 4 GiB VRAM trống và máy có ít nhất 1,5 GiB RAM trống, chương trình có thể yêu cầu chuyển các lớp lên GPU. Không đọc được bộ nhớ, nhiều GPU hoặc thiếu dung lượng thì chọn CPU. Không có chế độ phân tán. Khi gặp lỗi, chương trình thử lại trên CPU và dùng CPU cho các lô mới còn lại. Thiết bị ghi trong cấu hình là thiết bị được yêu cầu. Kiểm tra mức dùng GPU bằng công cụ hệ thống nếu cần xác nhận mức tăng tốc thực tế.

## Khắc phục nhanh

* **Thiếu model**. Kiểm tra Downloads hoặc SPARK_MODEL. SHA-256 phải bằng `7abd9859c10924be3c583945456fa9b25d0569484876105a7b7376f7938fffb7`.
* **Sai ZIP CPU**. Đối chiếu SHA-256 `6ddc1b22f4d41c191097cb1474e6ccc64d76f006c2b178cb04c61e64cddc103f`. Nếu runtime đã bị thay đổi, giải nén ứng dụng ra thư mục mới.
* **Chạy chậm hoặc hết bộ nhớ**. Thử --device cpu --profile light --threads 2 --batch 3. Giảm kích thước tệp. Giới hạn 20.000 dòng không đảm bảo đủ bộ nhớ cho mọi tệp 32 MiB.
* **Không có kết quả mới**. Kiểm tra dung lượng ổ, quyền ghi và state/run.lock. Chương trình thử thu hồi khóa của tiến trình đã kết thúc. Không di chuyển khóa khi tác vụ còn chạy. Xem runs/latest.json để biết phiên nào đã xuất trọn vẹn.
* **Đổi sang bản cũ**. Mở thư mục đã giữ lại của bản trước. Hai bản dùng thư mục dữ liệu riêng. Không chép bộ nhớ đệm hay thư mục runtime qua lại.
