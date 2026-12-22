---
title: "AuroFlow: Nếu GitHub Actions có thể lưu trữ một máy ảo Windows thì sao?"
description: "Thử nghiệm ảo hóa với QEMU/KVM, Windows, GitHub Actions và bộ nhớ lưu trữ bền vững trên Hugging Face."
date: 2026-12-09
tags:
  - github
  - virtualization
  - open-source
  - infrastructure
authors:
  - fox3000foxy
author_pubkey: "MFkwEwYHKoZIzj0CAQYIKoZIzj0DAQcDQgAEoFS9I15CAZojXYc6NMqggEYGct9o9b3JnWdXWOtlzgs2lclmqw8adtWgXUeeBMRHvm5LoajQ+OcImaAyA8jwYA=="
author_sig: "xO+BE+g6akgiy3GpvRFto7Q8rsOpuaqnleDJgm8jC7fBQZFzMrcCOkd3lUp4lwNe2zWAyxukENh+yirHuK56aA=="
---

Có lẽ bạn biết GitHub Actions dùng để biên dịch dự án, chạy kiểm thử hoặc triển khai trang web. Nhưng rốt cuộc, runner của GitHub Actions là gì? Đó là một máy tính cho phép chạy mã trong một khoảng thời gian giới hạn.

Vậy nếu chương trình chúng ta chạy đơn giản là một trình ảo hóa thì sao?

Hãy tưởng tượng bạn có thể thử nghiệm với một hệ điều hành Windows thực thụ mà không cần mua máy thứ hai, thuê máy chủ cả năm hay tự duy trì trình ảo hóa tại nhà. Và trên hết, bạn có thể tìm hiểu mã nguồn giúp mọi thứ hoạt động.

Điều khiến tôi thấy hứng thú là các thành phần cần thiết vốn đã có sẵn: GitHub Actions để chạy tác vụ, QEMU để ảo hóa, RDP để tương tác và QCOW2 để lưu trạng thái. Xét riêng lẻ thì chẳng có gì mang tính đột phá. Nhưng khi kết hợp lại, chúng cho phép chúng ta nghĩ lại về những gì một môi trường tích hợp liên tục có thể làm trong khuôn khổ thử nghiệm được cho phép.

Đây chính là kiểu câu hỏi tôi thích tự đặt ra. Không hẳn vì giải pháp này tiện hơn VPS, mà vì tôi muốn hiểu một công nghệ có thể được đẩy xa đến đâu. [AuroFlow](https://github.com/fox3000foxy/auroflow) ra đời như vậy.

## Ban đầu thậm chí còn chưa có AuroFlow

Lần theo lịch sử Git, tôi thấy có 85 commit từ ngày 26 đến 27 tháng 11: 32 commit cho bộ máy và 53 commit cho giao diện. Commit đầu tiên của bộ máy được tạo lúc 10:22 ngày 26 tháng 11 (giờ Pháp). Khi đó dự án vẫn có tên Windows Golden và chưa có bảng điều khiển.

Đến 10:31, workflow tự động đầu tiên xuất hiện. Chỉ vài phút sau, tôi đã bắt tay vào xử lý khả năng lưu trạng thái và tắt máy đúng cách. Tiếp đó là bộ nhớ đệm, đường hầm RDP và các bản sửa lỗi cho những tiến trình không kết thúc đúng cách.

Không phải mọi thứ đều thành công ngay lần đầu. Chẳng hạn, tôi từng thử lưu bộ nhớ đệm các gói APT, thay thế một bản triển khai ban đầu bị lỗi, rồi cuối cùng xóa hẳn phần tối ưu đó. Đôi khi xóa bớt mã còn thú vị hơn là viết thêm.

Đến 14:06, Windows Golden Panel đầu tiên xuất hiện trong một kho lưu trữ riêng. Sáng hôm sau, dự án đổi tên thành AuroFlow. Sau đó, giao diện phát triển thành một bảng điều khiển có thể tìm các workspace và hiển thị tài nguyên của máy ảo.

Một vài dấu mốc trong quá trình phát triển bộ máy: [workflow đầu tiên](https://github.com/fox3000foxy/auroflow-engine/commit/b138c0c), [lưu trạng thái bằng QCOW2](https://github.com/fox3000foxy/auroflow-engine/commit/e53ec3f), [xóa bộ nhớ đệm APT](https://github.com/fox3000foxy/auroflow-engine/commit/e235c0e).

## Máy ảo bên trong một workflow

![Kiến trúc AuroFlow: runner tạm thời chạy VM Windows, cung cấp RDP và lưu thay đổi QCOW2 để khôi phục.](assets/editorial/auroflow-architecture.svg)

*Workflow, truy cập từ xa và lưu trạng thái tạo thành vòng đời VM.*


Ý tưởng là khởi chạy một máy ảo Windows 10 IoT Enterprise LTSC 2021 thực thụ trên runner Linux bằng QEMU và tăng tốc phần cứng KVM. Đây không phải là mô phỏng desktop trong trình duyệt: Windows thực sự chạy bên trong một máy ảo.

Bộ máy của dự án, [auroflow-engine](https://github.com/fox3000foxy/auroflow-engine), chuẩn bị môi trường, tải ảnh đĩa và khởi chạy QEMU. Các trình điều khiển VirtIO đã được cài sẵn trong ảnh tham chiếu. Sau khi nén, ảnh có dung lượng 4,82 GiB.

Ưu điểm của KVM là không phải mô phỏng từng lệnh của bộ xử lý bằng phần mềm. Hệ điều hành khách có thể tận dụng ảo hóa phần cứng khi runner cung cấp tính năng này. Khác biệt đó khá đáng kể nếu bạn muốn làm được nhiều hơn là chỉ nhìn màn hình khởi động Windows.

## Nhưng làm thế nào để truy cập desktop?

Chạy máy ảo trên một runner từ xa đã tốt. Có thể tương tác với nó còn tốt hơn.

Tôi dùng RDP để truy cập desktop Windows và ngrok để thiết lập kết nối mạng. Bảng điều khiển lấy trạng thái phiên và cho phép tạo tệp kết nối RDP. Địa chỉ kết nối được mã hóa bằng khóa công khai Curve25519; khóa riêng tư vẫn nằm trong trình duyệt.

Dĩ nhiên, lớp mã hóa này không thay thế cơ chế xác thực của Windows. Cần bảo vệ tài khoản khách bằng mật khẩu mạnh và giới hạn quyền truy cập mạng. Đường hầm không phải là một bảo đảm an toàn.

## Vấn đề của máy dùng một lần

Runner biến mất khi workflow kết thúc. Vì vậy, nếu tôi sửa một tệp trong Windows, cài phần mềm hay thay đổi cài đặt, tôi không thể trông chờ vào ổ đĩa của runner để giữ lại những thay đổi đó.

Tôi có thể lưu toàn bộ ảnh đĩa mỗi lần tắt máy. Nhưng phải truyền vài gigabyte chỉ vì một vài tệp thay đổi thì hơi bất tiện.

QCOW2 cho phép tạo một đĩa chênh lệch tham chiếu đến ảnh nền bất biến. Các thao tác ghi của Windows được lưu vào lớp này thay vì ảnh gốc. Khi tắt máy đúng cách, bộ máy nén lớp mới bằng Zstandard rồi lưu vào một dataset Hugging Face riêng tư, cùng với trạng thái UEFI và TPM.

Ở lần khởi động tiếp theo, hệ thống khôi phục chuỗi lớp trước khi chạy Windows. Ngoài ra còn có thao tác hợp nhất các lớp: trong một bài kiểm thử được ghi lại, ba lớp có tổng dung lượng 1090,3 MiB được thu gọn còn 998,1 MiB, giảm 8,5%, đồng thời quá trình khôi phục và khởi động cũng được xác minh.

## Bộ nhớ đệm có thực sự đáng dùng không?

Các phép đo benchmark ban đầu của bộ máy cho thấy cần 52,79 giây để chuẩn bị ảnh khi không dùng bộ nhớ đệm. Khi có bộ nhớ đệm, riêng bước chuẩn bị chỉ còn 3,46 giây. Nghe thật ấn tượng, nhưng cũng cần tính thêm khoảng 39 giây để khôi phục bộ nhớ đệm.

Tính tổng thể, thời gian giảm từ 52,79 xuống khoảng 42,46 giây, tức giảm gần 20%. Đây không phải là số đo thời gian khởi động Windows hoàn chỉnh. Tôi muốn nhấn mạnh điểm này, vì một bài benchmark bỏ qua chi phí của phần việc được chuyển sang nơi khác có thể tạo ra ấn tượng khá sai lệch.

![Số đo lịch sử chuẩn bị image AuroFlow: không cache 52,79 giây; tổng có phục hồi cache 42,46 giây.](assets/editorial/auroflow-benchmark.svg)

*Tổng gồm khoảng 39 giây phục hồi và 3,46 giây chuẩn bị; không phải thời gian khởi động Windows đầy đủ.*

Lần sao lưu dữ liệu chênh lệch đầu tiên được ghi nhận mất khoảng 17 giây. Workflow dành riêng một khoảng thời gian cho thao tác này: với thời lượng tối đa được cấu hình là 300 phút, hệ thống gửi yêu cầu tắt máy qua ACPI sau 287 phút. Nếu không thể tắt máy đúng cách, hệ thống sẽ không công bố ảnh đĩa có thể đã bị lỗi.

Còn bộ nhớ đệm APT cuối cùng đã bị xóa: 42 dòng bị xóa, hai dòng được thêm vào. Tối ưu hóa không nhất thiết đồng nghĩa với việc tích lũy thêm các cơ chế lưu đệm.

Các số liệu ban đầu được ghi lại trong [README của bộ máy](https://github.com/fox3000foxy/auroflow-engine#caching-and-performance).

## Bảng điều khiển không cần máy chủ ứng dụng

Tôi không muốn bổ sung một máy chủ chạy thường trực chỉ để khởi động workflow. Vì vậy, bảng điều khiển Astro giao tiếp trực tiếp với API của GitHub và Hugging Face. Một Cloudflare Worker nhỏ đóng vai trò trung gian cho GitHub Device Flow, vì các endpoint OAuth không cho phép trình duyệt gửi yêu cầu CORS.

Việc sửa lỗi CORS cho bộ trung gian trong ngày đầu tiên đòi hỏi thay đổi bảy tệp và bổ sung kiểm thử. Ngày hôm sau, mã hóa phiên được tích hợp ở cả hai phía, bộ máy lẫn giao diện, trước khi bắt buộc mọi phiên phải được mã hóa.

Trạng thái hiển thị không chỉ dựa vào trạng thái của workflow mà còn xét đến bước thực sự đang chạy. Máy ảo đang tải đĩa xuống chưa sẵn sàng, dù GitHub báo tác vụ đang chạy.

Nhờ vậy, bảng điều khiển phân biệt được các trạng thái khởi động, sẵn sàng, tắt máy và sao lưu. Bảng cũng xác minh thông tin kết nối có thực sự thuộc về workflow đang hoạt động hay không.

## Những giới hạn của thử nghiệm

AuroFlow vẫn là một thử nghiệm ảo hóa trong môi trường CI. Các hạn mức, thời lượng tối đa, khả năng cung cấp KVM và điều khoản sử dụng của dịch vụ vẫn được áp dụng. GitHub Actions không phải dịch vụ VPS miễn phí, không giới hạn. Chỉ nên dùng kiểu thử nghiệm này cho mục đích được cho phép, tuân thủ giấy phép Windows và dùng hạ tầng phù hợp nếu cần một desktop từ xa hoạt động thường trực.

Việc bị gián đoạn đột ngột cũng có thể khiến lớp dữ liệu mới nhất không được sao lưu. Khả năng lưu trạng thái không bảo đảm rằng dữ liệu sẽ không bao giờ bị mất.

## Điều tôi thực sự thích ở ý tưởng này

Chúng ta thường gắn quyền truy cập hạ tầng máy tính với một gói thuê bao. Thế nhưng, để học hỏi, thử nghiệm trình ảo hóa hay tìm hiểu cách một hệ thống lưu trạng thái, không nhất thiết phải sở hữu toàn bộ hạ tầng đó.

AuroFlow minh họa cho ý tưởng này: tận dụng tài nguyên sẵn có để xây dựng một môi trường thử nghiệm bằng phần mềm mã nguồn mở mà bất kỳ ai cũng có thể nghiên cứu. Các gói miễn phí có thể giúp những thử nghiệm như vậy không phát sinh thêm chi phí, miễn là việc sử dụng nằm trong giới hạn và tuân thủ điều khoản của dịch vụ. Còn bản thân phần mềm thì không cần phải biến thành một gói thuê bao.

Đây không phải là một phát minh mới trong lĩnh vực ảo hóa. Chỉ là một cách kết hợp các công cụ khác đi, và chính điều đó khiến tôi thấy tuyệt vời.

## Vì sao tôi chia sẻ tất cả những điều này?

Tôi có thể giữ dự án này cho riêng mình. Nhưng điều tôi thích ở mã nguồn mở là bất kỳ ai cũng có thể đọc bộ máy, hiểu các lựa chọn kỹ thuật và có thể tìm ra giải pháp tốt hơn của tôi.

Điều tôi quan tâm ở đây không phải là bán máy ảo. Tôi muốn cho thấy một workflow cũng có thể trở thành phòng thí nghiệm ảo hóa, đồng thời chia sẻ những gì tôi đã học được khi xây dựng hệ thống này.

- [AuroFlow, bảng điều khiển](https://github.com/fox3000foxy/auroflow)
- [AuroFlow Engine](https://github.com/fox3000foxy/auroflow-engine)
