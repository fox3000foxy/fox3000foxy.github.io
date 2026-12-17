---
title: "Cách tôi dùng GitHub để lưu trữ thư viện nhạc của mình"
description: "RSS, tệp tĩnh, manifest và sharding: câu chuyện về kiến trúc phân phối nhạc không cần máy chủ ứng dụng."
date: 2026-12-09
tags:
  - github
  - rss
  - music
  - infrastructure
  - automation
authors:
  - fox3000foxy
author_pubkey: "MFkwEwYHKoZIzj0CAQYIKoZIzj0DAQcDQgAEoFS9I15CAZojXYc6NMqggEYGct9o9b3JnWdXWOtlzgs2lclmqw8adtWgXUeeBMRHvm5LoajQ+OcImaAyA8jwYA=="
author_sig: "03/5U9ptiIOuFegalREgEQc9TdsQ+zsKa4UUqZPSCRnZo5AlegJhBZtpiwfVzRa94Ivt8+24tIy1eckCLMggTQ=="
---

Tôi rất thích viết mã trong khi nghe nhạc. Tôi cũng thích tìm lời giải cho những vấn đề mà có lẽ mình hoàn toàn có thể xử lý theo cách đơn giản hơn.

Lần này, tôi muốn thử nghiệm một thư viện nhạc có thể truy cập bằng trình phát tương thích với RSS, mà không cần duy trì máy chủ ứng dụng chỉ để cung cấp các tệp âm thanh.

Điều tôi thấy tuyệt vời là trình phát nhạc, danh mục và máy chủ tệp không nhất thiết phải hợp thành một sản phẩm duy nhất. Ta có thể tách riêng chúng và dùng các định dạng mở để kết nối với nhau.

Hãy hình dung một bộ sưu tập các bản thu mà bạn có quyền phân phối, có thể nghe bằng nhiều trình phát khác nhau, không cần tài khoản trên nền tảng nhạc độc quyền hay thuê bao cho phần mềm quản lý thư viện. Danh mục có thể mang đi nơi khác, các tệp vẫn ở định dạng tiêu chuẩn và bạn có thể thay trình phát bất cứ lúc nào.

Vì sao lại dùng RSS? Vì trình phát podcast vốn đã biết cách lấy danh mục, hiển thị siêu dữ liệu và tải các tệp đính kèm. Tôi không cần phải làm lại những thứ đó.

## Danh mục chỉ là một tệp XML

![Chia shard RSS nhạc: manifest tạo feed danh mục tham chiếu tới các shard âm thanh tĩnh.](assets/editorial/music-rss-sharding.svg)

*Danh mục tạo trước khi phát; feed và âm thanh là tệp tĩnh.*


Một nguồn cấp RSS podcast chứa các mục gồm tiêu đề, siêu dữ liệu và phần tử `enclosure` trỏ đến một tệp âm thanh. Trình phát lấy XML, rồi yêu cầu tệp từ địa chỉ được chỉ định.

Do đó, danh mục và nơi lưu trữ có thể hoàn toàn tách biệt. Máy chủ cung cấp nguồn cấp thậm chí không cần chứa các tệp âm thanh.

Trong dự án của tôi, một script Python tạo RSS từ manifest JSON có tên `tracks.json`. Manifest mô tả thư viện và cung cấp những thông tin cần thiết để tạo nguồn cấp. Định dạng âm thanh được dùng là M4A, với kiểu MIME được khai báo là `audio/mp4`.

## Tôi không bắt đầu bằng sharding

Ngày 10 tháng 11, phiên bản đầu tiên dựa trên một kho mã nguồn và một nguồn cấp RSS. Sau đó, tôi thử Cloudflare R2 để tách phần lưu trữ âm thanh khỏi danh mục. Manifest JSON xuất hiện trong giai đoạn này, chủ yếu để tránh phải xây dựng lại toàn bộ trạng thái một cách mù quáng mỗi khi có cập nhật.

Tiếp đó, tôi chuyển sang làm việc với VLC. Tôi thử playlist XSPF, một nguồn cấp riêng có tên nghệ sĩ trong tiêu đề và nhiều cách trình bày siêu dữ liệu khác nhau. Hành vi của trình phát không phải lúc nào cũng như mong đợi: một số cột phụ thuộc vào việc phân tích tệp âm thanh thay vì thông tin trong nguồn cấp.

Cuối cùng, tôi bỏ các biến thể và chỉ giữ lại RSS. Vài giờ sau những commit đầu tiên, kiến trúc lưu trữ cũng thay đổi.

## Vì sao chia nhỏ phần lưu trữ?

Một trang tĩnh chứa vài tệp âm thanh không có gì phức tạp. Nhưng khi thư viện lớn dần, sẽ nảy sinh những vấn đề khác: kích thước bản triển khai, thời gian tải tệp và chi phí xuất bản lại toàn bộ danh mục chỉ vì một thay đổi nhỏ.

Tôi đã thử nghiệm kiến trúc dùng các shard. Một shard đơn giản là một phân vùng thư viện độc lập với những phần còn lại. Mã hiện tại gom mỗi nhóm 100 bản nhạc thành một shard, với dung lượng ước tính khoảng 250 MB mỗi nhóm. Đây chỉ là con số ước tính vì kích thước tệp không giống nhau.

Số thứ tự của bản nhạc quyết định nó thuộc phân vùng nào. Những bản nhạc đã xuất bản không bị phân phối lại mỗi khi có bài mới. Điều này quan trọng: URL mà trình phát đã lưu không nên thay đổi chỉ vì một bản nhạc mới xuất hiện.

## Dùng một manifest thay vì vô số danh mục

Manifest trung tâm vẫn là nguồn dữ liệu chuẩn. Nguồn cấp chính chứa tham chiếu đến các phân vùng khác nhau; mỗi phân vùng cũng có thể có phần RSS riêng.

Không cần cơ sở dữ liệu luôn chạy để trả lời yêu cầu phát nhạc. Danh mục được tạo từ trước, sau đó ứng dụng phía người dùng chỉ cần đọc các tệp tĩnh.

Tôi rất thích cách phân tách này: công việc phức tạp được thực hiện trong lúc xây dựng, chứ không phải mỗi lần có người truy cập.

## Tự động hóa việc cập nhật

GitHub Actions có thể so sánh hai phiên bản manifest và xác định những phân vùng đã thay đổi. Thay đổi về kích thước, mục mới hoặc mục bị xóa có thể kích hoạt quá trình xây dựng lại có chọn lọc.

Các workflow cũng dùng sparse checkout để chỉ lấy những tệp cần thiết cho quá trình xây dựng. Kết quả được đóng gói thành một artifact tĩnh, không cần sao chép lại toàn bộ tệp nhị phân vào lịch sử của từng kho xuất bản.

Quan trọng hơn cả, kiến trúc này giúp tôi hiểu rõ sự khác nhau giữa nơi lưu mã nguồn, danh mục và các artifact được phân phối. Đó là ba trách nhiệm riêng biệt, dù ban đầu chúng có thể trông giống nhau.

## Những chi tiết tốn nhiều thời gian hơn dự kiến

Lần triển khai phân vùng đầu tiên cho thấy một vấn đề khá bình thường: tên tệp. Dấu cách, Unicode và dấu ngoặc vuông không có cùng ý nghĩa đối với Git và các biểu thức glob.

Lịch sử cho thấy đã có nhiều cách thử lấy tệp, trong đó có `git archive` và `git cat-file`. Một số cách quá chậm khi dùng bản sao một phần. Cuối cùng, mã quay lại dùng sparse checkout, kèm xử lý tường minh cho các ký tự đặc biệt.

Khi xem lịch sử của mười kho xuất bản, tôi thấy ba nguyên mẫu đầu tiên nhận gần như đồng thời các bản sửa lỗi giống nhau. Bảy kho còn lại chỉ xuất hiện sau giai đoạn này. Kho xuất bản đầu tiên có mười commit, hai kho tiếp theo mỗi kho có chín commit, còn bảy kho cuối chỉ có hai commit mỗi kho.

Điều này cho thấy khá rõ dự án đã phát triển như thế nào: thử nghiệm kiến trúc trên một vài phân vùng, sửa các vấn đề trong quá trình xây dựng, rồi tái sử dụng cùng một mô hình cho những phân vùng còn lại. Template chung giúp tránh phải duy trì mười cách triển khai khác nhau.

Trong những ngày tiếp theo, tôi tiếp tục sửa lỗi đồng bộ: manifest chưa khớp với commit đã triển khai, các mục bị trùng sau khi đánh lại số thứ tự và những cập nhật cần được kích hoạt bằng cách so sánh trạng thái mong muốn với trạng thái thực tế đã xuất bản.

Ngày 29 tháng 11, tôi cũng xử lý lại ảnh bìa, chuyển từ hình thu nhỏ 120 pixel sang ảnh 1080 pixel. Commit chuyển đổi xác nhận dữ liệu âm thanh không thay đổi dù chỉ một bit.

Tính đến ngày 3 tháng 12, kho mã nguồn có 80 commit. Cộng với 9 commit trong danh mục công khai và 42 commit của mười kho xuất bản, tổng cộng có 131 commit trên mười hai kho. Vậy nên đây không phải là một hệ thống được thiết kế hoàn hảo ngay từ đầu, mà là kết quả của hàng loạt chỉnh sửa nhỏ, cuối cùng tạo nên một kiến trúc nhất quán.

## Nếu xây dựng một thư viện lâu dài, tôi sẽ làm gì?

GitHub Pages có giới hạn về dung lượng, lưu lượng và mục đích sử dụng. Chia tệp giữa nhiều trang web không đồng nghĩa với việc được phép vượt hạn mức hoặc lách điều khoản dịch vụ. Với thư viện lớn hoặc dịch vụ phát trực tuyến thường trực, nên dùng bộ lưu trữ đối tượng hoặc dịch vụ lưu trữ cá nhân phù hợp.

Ngoài ra, cần phân biệt rõ giữa việc sở hữu một tệp nhạc và có quyền phân phối tệp đó. Kho mã nguồn riêng tư không khiến một tệp được đăng trên trang công khai trở thành riêng tư. Kiến trúc kiểu này chỉ nên dùng cho bản thu cá nhân, tác phẩm có giấy phép cho phép phân phối hoặc tệp mà bạn đã có quyền phát hành.

## Miễn phí như một lựa chọn thiết kế

Điều tôi quan tâm trong thử nghiệm này là giảm số lượng thành phần cần duy trì và chi trả. Nguồn cấp RSS không cần máy chủ tính toán chạy thường trực. Tệp âm thanh tĩnh không cần API tùy chỉnh để phát.

Với một bộ sưu tập nhỏ mà bạn có quyền phân phối, các gói miễn phí phù hợp có thể là đủ. Với thư viện lớn hơn, có thể chuyển cùng kiến trúc này sang dịch vụ lưu trữ cá nhân hoặc bộ lưu trữ đối tượng. Nguyên tắc vẫn vậy, dù chi phí lưu trữ và băng thông có thay đổi.

Đây cũng là một hình thức độc lập: danh mục không bị khóa vào một ứng dụng cụ thể. Bạn có thể đổi trình phát hoặc nhà cung cấp dịch vụ lưu trữ mà không cần làm lại toàn bộ hệ thống.

## Điều tôi rút ra

Điều thú vị nhất trong thử nghiệm này không phải bản thân GitHub. Đó là việc thấy những công nghệ khá lâu đời như RSS vẫn hữu ích đến mức nào khi kết hợp với các công cụ tự động hóa hiện đại.

Chỉ cần một manifest, một trình tạo XML và các tệp tĩnh là đã có thể xây dựng phần lớn một hệ thống phân phối. Không cần tạo API cho mọi vấn đề.

Và đó chính là kiểu kiến thức tôi thích chia sẻ miễn phí: các ý tưởng và lựa chọn kiến trúc để người khác có thể tái sử dụng trong dự án của riêng họ.
