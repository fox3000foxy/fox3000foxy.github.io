---
title: "LeanMCP: trao cho AI năng lực tác tử mà không giao chìa khóa hệ thống"
description: "Vì sao tôi bắt đầu với một máy chủ MCP bằng Python rồi viết lại bằng C++20: kiến trúc, phiên, worker giới hạn và các ranh giới bảo mật."
date: 2026-12-09
tags:
  - linux
  - mcp
  - cpp
  - open-source
  - security
authors:
  - fox3000foxy
author_pubkey: "MFkwEwYHKoZIzj0CAQYIKoZIzj0DAQcDQgAEoFS9I15CAZojXYc6NMqggEYGct9o9b3JnWdXWOtlzgs2lclmqw8adtWgXUeeBMRHvm5LoajQ+OcImaAyA8jwYA=="
author_sig: "WFNFgZPG5uwSSHjrcqkofKRptPboj8oZfrEh3qdpeqM8tWrwjdYWnOpKmzkPVS7yioz53V4eis1i7bgjnx3aVg=="
---

Một AI có thể giải thích lệnh Linux thì rất tiện. Nhưng một AI có thể xem trạng thái máy và thực hiện một vài thao tác được xác định rõ lại thuộc một loại công cụ khác. Mục tiêu ban đầu của tôi gần như là một nghịch lý: trao cho AI năng lực tác tử mà không phải cài cả bộ công cụ chuyên biệt vào ứng dụng khách. [Model Context Protocol](https://modelcontextprotocol.io/) cho phép chuyển những năng lực này sang một máy chủ riêng biệt, minh bạch. Đó là ý tưởng đằng sau [LeanMCP](https://github.com/fox3000foxy/LeanMCP): kết nối một trợ lý tương thích MCP với các công cụ chẩn đoán Linux mà không bắt đầu bằng việc cấp cho nó một shell không giới hạn.

Tôi tự hỏi một câu khá đơn giản: liệu có thể khiến AI hữu ích hơn trên một máy thật mà không biến máy chủ thành cửa hậu không? Câu trả lời không phải là “chỉ cần dùng MCP”. Giao thức cung cấp giao diện để khám phá và gọi công cụ. Quyền hạn, xác thực, giới hạn thực thi và việc lựa chọn công cụ vẫn cần được thiết kế.

Dự án vẫn đang ở giai đoạn thử nghiệm. Tôi muốn nói rõ điều này ngay từ đầu, vì khoảng cách giữa một bản trình diễn thú vị và một dịch vụ sẵn sàng công khai trên Internet là rất lớn.

## Cung cấp công cụ, nhưng là những công cụ nào?

![Kiến trúc LeanMCP: yêu cầu MCP đã xác thực chọn thao tác rõ ràng, worker giới hạn chạy lệnh cố định.](assets/editorial/leanmcp-architecture.svg)

*Giới hạn worker kiểm soát tài nguyên nhưng không tạo sandbox.*


Từ “tác tử” có thể khiến người ta nghĩ rằng AI đột nhiên được cấp quyền truy cập chung vào máy tính. Không nhất thiết phải như vậy. Một máy chủ MCP có thể công bố một danh sách hàm cụ thể, mỗi hàm có tham số và phạm vi xác định. Sau đó, ứng dụng khách có thể yêu cầu chạy một trong các hàm đó.

Với LeanMCP, điểm khởi đầu là chẩn đoán máy Linux. Ta có thể cung cấp thông tin như dung lượng đĩa, bộ nhớ, kernel, tiến trình, một số dịch vụ, hoặc trạng thái máy ảo khi có sẵn các lệnh tương ứng. Danh sách lệnh tích hợp sẽ ánh xạ một tên hành động đã biết sang một chương trình và các đối số được xác định trước. Mô hình này rất khác với việc chuyển một chuỗi tùy ý cho `/bin/sh`.

```text
Assistant
   |
   | requête MCP authentifiée
   v
LeanMCP
   |
   +--> outil de diagnostic explicitement listé
   |
   +--> réponse structurée
```

Vì vậy, máy chủ không tự đoán “kiểm tra máy” nghĩa là gì. Nó cung cấp các thao tác có tên và có thể xem lại cách triển khai. Đây là một ranh giới hữu ích: trợ lý chọn trong số các năng lực được cung cấp, còn máy chủ chịu trách nhiệm quyết định chấp nhận điều gì và thực thi ra sao.

## Bản mẫu đầu tiên viết bằng Python

Câu chuyện bắt đầu với một phiên bản Python dựa trên FastMCP và Uvicorn. Phiên bản này giúp tôi nhanh chóng ghép nối giao thức HTTP, khả năng quản lý MCP và các công cụ chẩn đoán thực tế. Kho tham chiếu vẫn là một bản mẫu riêng biệt, không có lịch sử Git công khai để khai thác; vì vậy, thông tin về giai đoạn đầu đến từ mã nguồn và README, chứ không phải dòng thời gian commit.

Phiên bản này dùng Streamable HTTP, URL `/mcp` và token được truyền dưới dạng tham số truy vấn. Máy chủ so sánh token và có thể cung cấp một số công cụ: liệt kê lệnh, chạy một hành động định sẵn, kiểm tra các mục tạm thời và đề xuất dọn dẹp kèm bản xem trước. Một công cụ shell tùy ý cũng có sẵn dưới dạng tùy chọn phải bật rõ ràng, cùng cảnh báo về đặc quyền của nó.

Bản mẫu cũng cho thấy một khó khăn trong vận hành: tiến trình Python và môi trường phụ thuộc của nó tiêu tốn bộ nhớ đáng kể đối với một dịch vụ chủ yếu chỉ chờ yêu cầu. Trong một lần quan sát trước đây, RSS của cả Python và `uv` vào khoảng 97 MiB. Con số này mô tả một bản cài đặt và lần quan sát cụ thể, không phải quy luật chung về Python hay một phép so sánh có kiểm soát giữa các cách triển khai. Tuy vậy, nó đủ khiến tôi muốn thử một phiên bản native nhỏ gọn hơn.

Mục tiêu không phải chứng minh C++ luôn tốt hơn. Tôi chủ yếu muốn hiểu máy chủ thực sự cần những gì, giảm phụ thuộc lúc chạy và xem liệu một bản triển khai trực tiếp hơn có phù hợp hơn với vai trò của một dịch vụ Linux nhỏ hay không.

## Viết lại bằng C++20

Kho công khai [LeanMCP](https://github.com/fox3000foxy/LeanMCP) có một bản triển khai C++20 sử dụng, trong số những thư viện khác, json-c và OpenSSL. Máy chủ mở một socket cục bộ, xử lý yêu cầu HTTP, xác minh token và giao tiếp bằng JSON-RPC/MCP. So với một bộ web Python hoàn chỉnh, mã nguồn ngắn hơn, nhưng “ngắn” không tự động có nghĩa là “an toàn” hay “đầy đủ”.

Tệp nhị phân native được quan sát trong cây làm việc có dung lượng khoảng 136 KiB. Đây là kích thước của một tệp thực thi cụ thể được xây dựng với một cấu hình cụ thể. Nó không phải tổng dung lượng cài đặt, cũng không bao gồm các thư viện dùng chung, tệp cấu hình, lệnh hệ thống được gọi hay công cụ phát triển. Con số RSS native 9,3 MiB được nhắc đến là từ một phép đo trước đây và không nên nhầm với dung lượng của tệp nhị phân này. Hai giá trị trả lời hai câu hỏi khác nhau.

![Quan sát RSS lịch sử LeanMCP: Python cùng uv gần 97 MiB, C++ native được ghi nhận 9,3 MiB.](assets/editorial/leanmcp-rss-observations.svg)

*Đây không phải phép đo có kiểm soát hay so sánh cùng điều kiện.*

Tương tự, các quan sát về bộ nhớ Python và C++ không phải benchmark có thể tái lập theo kiểu “mọi yếu tố đều như nhau”. Phiên bản, các tiến trình được tính, thư viện đã nạp, phiên và thời điểm đo đều có thể làm RSS thay đổi. Tôi xem chúng là những manh mối thúc đẩy việc tạo bản mẫu, chứ không phải lời hứa về mức cải thiện cho mọi kiểu triển khai.

Một khác biệt quan trọng nữa là máy chủ native chạy các tệp thực thi theo đường dẫn và đối số cụ thể cho những hành động đã định trước. Một số biện pháp kiểm soát được giới hạn: số kết nối đồng thời bị hạn chế, phiên hết hạn sau một khoảng không hoạt động, và bảng phiên có dung lượng tối đa. Những giới hạn này giúp hành vi dễ dự đoán hơn khi có lỗi hoặc bị yêu cầu quá mức. Chúng không phải biện pháp phòng thủ toàn diện trước kẻ tấn công.

## Phiên MCP không phải chuyện phụ

Máy chủ Streamable HTTP MCP không chỉ nhận một yêu cầu JSON rồi trả lại JSON. Quá trình khởi tạo thương lượng phiên bản giao thức và có thể tạo một phiên mà ứng dụng khách phải tiếp tục sử dụng. Sau đó, máy chủ cần xử lý header, mã phiên, thông báo, lời gọi công cụ và phản hồi theo đúng thứ tự.

Các commit công khai ghi lại một số vấn đề đã gặp. Sau bộ khung ban đầu, tôi phải sửa cách xử lý nhiều giá trị trong header `Accept`, xử lý Unicode trong JSON cho đúng, rồi giới hạn số phiên tăng lên bằng thời hạn hết hạn và cơ chế loại bỏ LRU. Một bản sửa khác xử lý tình trạng pipe bị chặn và worker bị bão hòa khi tiến trình con vẫn giữ các file descriptor đang mở.

Đây là những chi tiết dễ bị đánh giá thấp nếu chỉ nhìn vào một bản trình diễn mà `tools/list` hoạt động. Ứng dụng khách thực tế có thể tái sử dụng một phiên, gửi yêu cầu đồng thời, ngắt kết nối giữa lúc xử lý hoặc gửi header ở dạng không mong đợi. Bản triển khai cần phản ứng đúng trong những tình huống đó, hoặc ghi rõ những gì nó chưa hỗ trợ.

Phiên bản hiện tại vẫn là bản phát hành thử nghiệm. README công khai vẫn liệt kê các giới hạn giao thức và những kiểm thử cần hoàn thiện, đặc biệt là về hủy tác vụ, độ vững chắc của HTTP và một số tình huống dọn dẹp. Việc đã thử nghiệm với một ứng dụng khách chính thức hoặc ChatGPT không có nghĩa là mọi ứng dụng khách MCP, mọi phiên bản giao thức và mọi cấu hình đều tương thích.

## Worker có giới hạn không phải sandbox

Khi một dịch vụ chạy tiến trình, cần kiểm soát ít nhất ba điều: có thể chạy những gì, tiến trình chạy bao lâu và nó có thể tiêu thụ bao nhiêu tài nguyên. Danh sách hành động là hàng rào đầu tiên. Thời hạn và giới hạn đầu ra giúp giảm một số nguy cơ bị treo. Số worker có giới hạn ngăn mỗi kết nối tạo ra số luồng không giới hạn.

Nhưng giới hạn ở cấp ứng dụng không cô lập tiến trình. Công cụ do LeanMCP chạy sẽ kế thừa quyền của tài khoản khởi chạy máy chủ. Nếu tài khoản đó có thể đọc một tệp, ghi vào một thư mục hoặc truy cập socket cục bộ, thì công cụ về lý thuyết cũng có thể làm như vậy. Chạy chương trình không phải root là một thực hành tốt để giảm đặc quyền, nhưng điều đó không tạo thành sandbox.

Đặc biệt, tùy chọn shell khác hẳn các hành động định sẵn. Nếu được bật, lệnh nhận vào sẽ chạy với quyền của tài khoản dịch vụ. Các chú giải MCP cho biết một thao tác có thể phá hoại hoặc truy cập thế giới bên ngoài không tự ngăn chặn điều gì. Chúng cung cấp thông tin cho ứng dụng khách, chứ không thay thế chính sách cấp quyền ở phía máy chủ.

Vì vậy, tôi sẽ không giới thiệu LeanMCP như một cách an toàn để mở shell cho AI. README khuyến nghị dùng kết nối riêng tư đáng tin cậy và nói rõ rằng máy chủ không phải sandbox. Các tham số truyền trong URL cũng có thể xuất hiện trong nhật ký của proxy. Token nằm trong query string vẫn là bí mật có thể rò rỉ qua các hệ thống trung gian.

## Công cụ dọn dẹp cần đặc biệt thận trọng

Việc kiểm tra và xóa tệp tạm cho thấy rõ vì sao giao diện cần làm chậm các thao tác nguy hiểm. Trong phiên bản Python tham chiếu, công cụ dọn dẹp trước tiên yêu cầu tạo bản xem trước. Người dùng có thể xác nhận xóa sau đó, và các mục được chọn phải đáp ứng một số tiêu chí: là tệp thông thường, thuộc sở hữu của tài khoản dịch vụ, đủ cũ, có số liên kết phù hợp, đồng thời inode và thiết bị đã được xác minh.

Ngay cả với những biện pháp này, README vẫn nhắc rằng kiểm tra các tệp đang mở bằng `lsof` chỉ là nỗ lực tốt nhất. Việc đó không chứng minh rằng không có tiến trình nào khác đang dùng mục tiêu, và vẫn có thể xảy ra tranh chấp giữa lúc kiểm tra với lúc xóa. Không nên tóm tắt điều này thành “dọn dẹp không có rủi ro”. Bản xem trước giúp tránh nhầm lẫn, nhưng không khiến thao tác xóa trở nên nguyên tử hay vô hại.

Cũng cần xem xét phạm vi thực tế của thao tác: việc kiểm tra có thể liệt kê các mục ở cấp đầu tiên, nhưng kích thước thư mục không được tính đệ quy. Khi một công cụ thao tác với hệ thống tệp, mô tả chính xác các giới hạn quan trọng không kém tên gọi của nó.

## Vì sao viết dự án này dưới dạng mã nguồn mở?

Tôi thấy việc xây dựng giao diện giữa mô hình và máy thật rất thú vị, nhưng kết quả chỉ có ý nghĩa khi các giới hạn được thể hiện rõ. Giao thức MCP giúp tích hợp dễ dàng. Mã nguồn và công cụ có thể được kiểm tra. Người dùng có thể hiểu những năng lực nào được cung cấp và quyết định liệu họ có mức cô lập cần thiết để bật chúng hay không.

Đây cũng là vấn đề về khả năng tiếp cận kỹ thuật. Một máy chủ Linux nhỏ, có thể biên dịch tại chỗ và không phụ thuộc vào một dịch vụ lưu trữ lớn, có thể dễ nghiên cứu, sửa đổi và điều chỉnh hơn. Mã nguồn mở không xóa bỏ chi phí bảo trì, rủi ro hay giới hạn phần cứng. Ít nhất, nó cho phép kiểm tra điều gì đang diễn ra thay vì yêu cầu mọi người tin vào một chiếc hộp đen.

Tôi không muốn khiến mọi người nghĩ rằng hạ tầng không tốn chi phí. Máy vẫn cần điện, bảo trì và bảo vệ. Một gói miễn phí hoặc chiếc máy tính sẵn có có thể đủ cho phòng thí nghiệm cá nhân, nhưng đó không phải năng lực vô hạn để cung cấp cho tất cả mọi người.

## Tiếp theo: từ bằng chứng khái niệm đến thứ gì đó vững chắc hơn

Việc viết lại bằng native là một bài tập hữu ích, nhưng vẫn có khoảng cách giữa “máy chủ phản hồi” và “có thể giao cho nó quyền trên một máy”. Những hướng cần làm tiếp rất rõ ràng: kiểm thử giao thức với nhiều ứng dụng khách, hành vi khi chịu tải, thời hạn dọn dẹp, lỗi mạng và chính sách truy cập không chỉ dựa vào một URL bí mật đơn giản.

Tôi cũng muốn tiếp tục phân biệt điều gì được giao thức bảo đảm với điều gì do bản triển khai bảo đảm. MCP mô tả cách công bố và gọi công cụ. Nó không tự động khiến lệnh trở nên an toàn, không quyết định ai được phép chạy chúng và cũng không biến Linux thành sandbox.

Với tôi, chính điều đó khiến trải nghiệm này thú vị. AI không cần toàn quyền truy cập để trở nên hữu ích hơn. Một số ít năng lực được lựa chọn kỹ, có tài liệu và giới hạn rõ ràng, có thể đủ để khiến việc chẩn đoán trở nên tương tác hơn. Và khi phạm vi cần mở rộng, bảo mật cũng phải phát triển theo.

LeanMCP vẫn là một dự án thử nghiệm, nên hãy sử dụng với hiểu biết đầy đủ và trong môi trường phù hợp. Kho công khai cho phép theo dõi mã nguồn và quá trình phát triển: [fox3000foxy/LeanMCP](https://github.com/fox3000foxy/LeanMCP).
