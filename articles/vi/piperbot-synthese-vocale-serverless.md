---
title: "PiperBot: giúp bot Discord đọc văn bản bằng tổng hợp giọng nói serverless"
description: "Từ bộ nhớ đệm ONNX bền vững trên máy, đến API Piper bằng WebAssembly, rồi endpoint Discord trên Cloudflare Workers."
date: 2026-12-09
tags:
  - discord
  - tts
  - serverless
  - wasm
  - cloudflare
  - vercel
authors:
  - fox3000foxy
author_pubkey: "MFkwEwYHKoZIzj0CAQYIKoZIzj0DAQcDQgAEoFS9I15CAZojXYc6NMqggEYGct9o9b3JnWdXWOtlzgs2lclmqw8adtWgXUeeBMRHvm5LoajQ+OcImaAyA8jwYA=="
author_sig: "/AUiudthKdjEcTJ1E57R2oGHjz1YHd3Ow26NNs/up/He0uZjiJjlrkl4Rqzbm60lWHiLmMSApvizfefRy3YHUQ=="
---

Một bot Discord chuyển văn bản thành tệp âm thanh nghe có vẻ rất bình thường. Thế nhưng, đằng sau một lệnh như `/infer run` là nhiều vấn đề cần giải quyết: tìm giọng đọc, tải mô hình, chuyển văn bản thành âm vị, chạy ONNX, tạo tệp WAV, rồi gửi tệp đó cho Discord mà không phải để một máy tính bận chạy liên tục.

Đó là hành trình tôi đã khám phá với [PiperBot](https://github.com/fox3000foxy/piperbot). Dự án bắt đầu là một bot TypeScript sử dụng engine Piper native với phiên ONNX được giữ trong bộ nhớ. Sau đó, dự án có thêm API HTTP, rồi một biến thể serverless, trong đó engine và bot Discord được triển khai trên hai môi trường khác nhau.

Dòng thời gian khá đáng chú ý. Ngày 15 tháng 10, tôi đã tìm cách tránh khởi chạy lại toàn bộ engine mỗi lần tổng hợp. Hôm sau, API HTTP xuất hiện. Đến ngày 14 tháng 11, tôi thử một hướng hoàn toàn khác: chuyển văn bản thành âm vị bằng eSpeak qua WebAssembly, suy luận ONNX WASM trên Vercel và xác minh tương tác Discord trong một Cloudflare Worker.

![Các luồng PiperBot: suy luận Piper native có hàng đợi hoặc Discord interaction qua Worker và API WASM.](assets/editorial/piperbot-architecture.svg)

*Các luồng có đánh đổi khác nhau về runtime, triển khai và cache.*

## Bước đầu tiên: không khởi động lại Piper cho mỗi câu

Phiên bản bot đầu tiên là một tiến trình TypeScript chạy liên tục với `discord.js`. Nó cung cấp các lệnh như `/infer run`, `/models`, `/dataset list` và `/help`. Người dùng chọn một mô hình, nhập văn bản và có thể điều chỉnh nhiều tham số tổng hợp: `length_scale`, `noise_scale`, `noise_w`, speaker cho mô hình đa giọng, khoảng lặng giữa các câu hoặc âm lượng.

Điểm cốt yếu là vòng đời của engine. Một cách đơn giản để gọi Piper là khởi chạy một tiến trình mới cho mỗi đoạn văn bản. Cách đó hoạt động, nhưng lặp lại nhiều thao tác tốn kém: khởi động, nạp mô hình và khởi tạo runtime. Ngược lại, tích hợp native `pipertts` giữ một phiên ONNX luôn mở. Nhật ký dự án ghi nhận thời gian suy luận khi đã khởi động khoảng 260 ms, so với khoảng 2,5 giây khi dùng cách chạy CLI làm đối chứng. Kết quả này chỉ đúng trong bối cảnh và cấu hình đó, không phải benchmark tổng quát cho Piper.

Mô hình được tìm trong danh mục giọng đọc và tải theo yêu cầu từ Hugging Face. Các tệp được lưu trong RAM, tại `/dev/shm` nếu vùng này khả dụng. Bộ nhớ đệm giữ giọng vừa dùng trong năm phút không hoạt động, sau đó cơ chế loại bỏ sẽ xóa các tệp tương ứng. Cách này tránh giữ mọi mô hình trong bộ nhớ vô thời hạn mà vẫn tăng tốc các yêu cầu lặp lại.

```text
Commande Discord
      |
      v
Queue FIFO --> voix résolue --> modèle en cache RAM
                                |
                                v
                         session ONNX
                                |
                                v
                              WAV
```

Tôi chọn một hàng đợi FIFO chỉ xử lý một tác vụ tổng hợp tại một thời điểm. Đây là một giới hạn có chủ ý, không phải kỹ thuật song song hóa. Cách này giúp tải dễ dự đoán hơn và tránh nhiều tác vụ suy luận nặng cạnh tranh trong cùng một tiến trình. Đổi lại, các yêu cầu phải chờ đến lượt. Bot đặt thời gian chờ trong hàng đợi là 60 giây: nếu một yêu cầu chưa bắt đầu trong khoảng này, nó sẽ bị hủy thay vì bị treo vô thời hạn.

## Một API nhỏ để tách Discord khỏi engine

Ngày 16 tháng 10, kho dự án bổ sung một API HTTP cục bộ. API cung cấp các endpoint như `/health`, `/models`, `/speakers` và `/synthesize`. Việc này tách biệt hai trách nhiệm: giao diện Discord xử lý tương tác và trình bày kết quả, còn dịch vụ suy luận tạo âm thanh.

Sự tách biệt này hữu ích ngay cả trước khi nói đến serverless. Có thể kiểm thử API độc lập với bot. API cũng có thể phục vụ các ứng dụng khách khác ngoài Discord. Khi tổng hợp, handler tìm mô hình, kiểm tra văn bản rồi chuyển các tùy chọn đến giọng đã nạp. Phản hồi là một tệp WAV trực tiếp, đồng thời một header báo thời gian suy luận.

Hàng đợi vẫn xử lý tuần tự. Đây không phải chi tiết triển khai mà tôi muốn che giấu: nếu dịch vụ nhận nhiều việc hơn khả năng xử lý, độ trễ sẽ tăng. Hàng đợi cần có chiến lược xử lý khi quá tải và ngân sách vận hành, chứ không chỉ tích lũy yêu cầu.

Ở giai đoạn này, bot và API chạy trong một tiến trình cần được khởi động và duy trì. Với một dự án cá nhân, điều đó có thể hợp lý. Nhưng tôi cũng muốn xem liệu có thể chuyển việc xử lý sang các hàm chỉ được kích hoạt khi cần hay không.

## Hướng Vercel: biên dịch các thành phần thay vì chạy Piper

Kho [piper-vercel](https://github.com/fox3000foxy/piper-vercel) thử nghiệm một kiến trúc khác. Thay vì nạp module native, hàm Vercel dùng bộ chuyển văn bản thành âm vị eSpeak được biên dịch sang WebAssembly, rồi dùng `onnxruntime-web` với backend WASM để chạy mô hình Piper.

Luồng xử lý trở thành:

```text
Texte
  -> eSpeak / piper-phonemize en WASM
  -> phonèmes IPA
  -> identifiants du modèle
  -> ONNX Runtime Web en WASM
  -> échantillons PCM
  -> WAV
```

Việc phân biệt giữa “WASM có sẵn” và “gói này hoạt động nguyên trạng trong một hàm serverless” đòi hỏi thêm công sức. Gói chuyển văn bản thành âm vị cũng có một cầu nối native `.node`, không phù hợp với runtime mục tiêu. Vì vậy, mã nguồn dùng giao diện WASM mà không nạp cầu nối đó, khởi tạo tường minh dữ liệu eSpeak và sao chép cây thư mục của dữ liệu vào `/tmp`, nơi có thể ghi trong môi trường này.

Lịch sử dự án cho thấy các bước nối tiếp nhau: suy luận Piper đầu tiên bằng WASM, chuyển sang chỉ dùng bộ chuyển văn bản thành âm vị WASM, bổ sung đầy đủ dữ liệu eSpeak, rồi hỗ trợ nhiều giọng và mô hình. Các tệp WASM cùng dữ liệu chuyển văn bản thành âm vị được đóng gói cùng hàm. Còn mô hình được tìm trong danh mục và tải từ Hugging Face khi cần.

Mã nguồn giữ các phiên ONNX trong bộ nhớ bằng bộ nhớ đệm LRU giới hạn ở hai giọng. Bộ nhớ vì thế không vô hạn, và một hàm khởi chạy lạnh có thể phải tải rồi khởi tạo mô hình trước khi tổng hợp. Trong môi trường có vòng đời thay đổi, bộ nhớ đệm trong RAM chỉ là một tối ưu hóa tùy thời điểm: nó giúp yêu cầu nóng chạy nhanh hơn, nhưng không nên mặc định rằng nó sẽ tồn tại qua mọi lần gọi.

API cũng đảm nhiệm việc chuyển PCM thành WAV. Tệp có header RIFF, định dạng mono 16 bit và tần số lấy mẫu lấy từ cấu hình mô hình. Trong bản triển khai này, âm thanh không được tạo theo luồng: suy luận tạo ra toàn bộ kết quả trước, rồi handler mới trả về tệp hoàn chỉnh.

## Một Worker nhận tương tác Discord

Thành phần thứ ba là [piper-interactions-worker](https://github.com/fox3000foxy/piper-interactions-worker), một Cloudflare Worker dùng Hono. Thay vì duy trì kết nối Gateway, tích hợp này dùng URL Interactions Endpoint của Discord. Discord gửi các sự kiện HTTP đến Worker.

Điểm then chốt là xác minh Ed25519. Worker đọc nội dung thô của yêu cầu và các header chữ ký, rồi xác minh chữ ký bằng khóa công khai Discord trước khi phân tích và xử lý tương tác. Bước này cho phép từ chối các yêu cầu không đến từ cơ chế ký được mong đợi. Tuy nhiên, nó không loại bỏ nhu cầu bảo vệ các bí mật cấu hình khác, chẳng hạn token ứng dụng hoặc quyền truy cập API suy luận.

Với một lệnh, Worker nhanh chóng trả lời bằng xác nhận xử lý trì hoãn, rồi tiếp tục công việc bằng `waitUntil`. Worker lấy định nghĩa mô hình qua API, gửi văn bản và tham số đến endpoint tổng hợp, nhận các byte WAV rồi chỉnh sửa phản hồi Discord thông qua webhook. Trong kiến trúc này, Worker không tự chạy mô hình: nó điều phối một API tổng hợp được lưu trữ trên Vercel.

```text
Discord
  | POST signé
  v
Cloudflare Worker
  | vérification Ed25519
  | accusé de réception rapide
  +-----------------------> API Vercel
                              | WASM phonemizer
                              | ONNX Runtime Web
                              v
                         audio WAV
  <--------------------- Worker modifie le message
```

Phản hồi của `/models` và `/dataset` có thể được phân trang bằng các nút. Trạng thái phân trang được mã hóa trong `custom_id` của nút thay vì lưu trong một phiên ứng dụng bền vững. Dù vậy, lịch sử không hoàn toàn vắng mặt: kết quả có chứa một dấu vết được mã hóa bằng ký tự vô hình, và nút “Stats” có thể giải mã dấu vết đó để hiển thị thông tin như mô hình, speaker, một số tham số và tổng thời lượng.

Đây là ý tưởng thú vị, nhưng cần mô tả chính xác. Nó không phải cơ sở dữ liệu bền vững hay kỹ thuật bảo mật thông tin. Dữ liệu được mang trong nội dung tương tác và vẫn gắn với tin nhắn Discord. Cơ chế này giúp tránh việc lưu một bảng phiên ở phía Worker cho trạng thái trình bày đó.

## Mối liên hệ với một thử nghiệm serverless khác

Kiến trúc này khiến tôi nhớ đến [Konosuba RPG](/blog/konosuba-rpg), dự án tôi đã mô tả trong một bài viết khác. Trong cả hai trường hợp, Discord có thể gửi tương tác HTTP đã ký đến một endpoint, và ứng dụng không cần phụ thuộc vào một tiến trình luôn giữ kết nối Gateway. Cả hai dự án cho thấy cách xây dựng tương tác mà không cần trạng thái ứng dụng bền vững cho từng lần nhấp.

Sự tương đồng dừng lại ở những chỗ nhu cầu khác nhau. Konosuba RPG tính lại trạng thái chiến đấu và dựng hình ảnh; PiperBot yêu cầu một dịch vụ khác suy luận âm thanh rồi trả về một tệp. Tôi không khẳng định Konosuba RPG dùng PiperBot hay pipeline TTS này. Đây là phép so sánh về kiến trúc tương tác HTTP, không phải mối phụ thuộc kỹ thuật giữa hai dự án.

## Những đánh đổi của serverless

Serverless thay đổi hình thức hạ tầng, chứ không xóa bỏ các giới hạn vật lý. Một hàm khởi chạy lạnh cần nạp môi trường, có thể phải tải mô hình và khởi tạo engine WASM. Một hàm đang nóng có thể tái sử dụng bộ nhớ đệm trong RAM, nhưng hành vi này không phải hình thức lưu trữ được bảo đảm. Mô hình nặng cũng có thể làm tăng thời gian tải, bộ nhớ cần dùng và kích thước tạo tác.

Cũng cần tính đến tính đồng thời. Phiên bản native đầu tiên xếp rõ ràng các tác vụ tổng hợp vào một hàng đợi FIFO tuần tự. Trong API serverless, bộ nhớ đệm giọng đọc và hàm suy luận nằm trong một môi trường có thể được tái sử dụng, nhưng không nên biến điều đó thành lời hứa rằng mọi tác vụ trên toàn hệ thống đều được tuần tự hóa hoặc các instance dùng chung bộ nhớ. Nền tảng có thể tạo nhiều instance độc lập, và hạn mức cũng như giới hạn của từng gói dịch vụ vẫn có hiệu lực.

Vì vậy, tôi không muốn giới thiệu cấu hình này như hạ tầng miễn phí và không giới hạn. Các gói miễn phí giúp thử nghiệm dễ tiếp cận hơn, nhưng chúng có ngân sách, điều kiện và giới hạn có thể thay đổi. Mô hình tải về tiêu thụ mạng, quá trình chạy tiêu thụ năng lực tính toán, còn Discord có những giới hạn riêng về thời gian phản hồi và kích thước tệp đính kèm.

Vẫn còn các vấn đề về bảo vệ dữ liệu. Trong luồng serverless, văn bản cần tổng hợp đi qua API Vercel, nơi chuyển nó đến engine. Không nên gửi dữ liệu nhạy cảm vào đó nếu chưa xem xét cách triển khai, nhật ký và điều khoản của nhà cung cấp. Việc hàm chỉ tồn tại tạm thời tự nó không bảo đảm rằng nội dung chưa từng được ghi vào nhật ký.

## Điều tôi yêu thích ở dự án này

PiperBot kết hợp nhiều quyết định rất khác nhau quanh một ý tưởng dễ tiếp cận: cho phép mọi người khám phá các giọng đọc do cộng đồng tạo ra và thử chúng trực tiếp trong Discord. Tiến trình native chạy liên tục cho thấy lợi ích của việc giữ mô hình đã nạp. API HTTP cho thấy cách tách giao diện khỏi engine. Bản mẫu Vercel cho thấy có thể thay cầu nối native bằng các thành phần WebAssembly, đổi lại là một luồng tích hợp khác. Worker cho thấy bot có thể xử lý tương tác mà không cần duy trì kết nối liên tục.

Đây không phải ba phiên bản có thể hoán đổi cho nhau. Bản native là bot TypeScript có phụ thuộc chạy liên tục. API cục bộ bổ sung một điểm tích hợp. Phiên bản Vercel/Cloudflare phân phối việc xử lý giữa nhiều dịch vụ. Mỗi lựa chọn đều chuyển dịch các đánh đổi về bộ nhớ, khởi động lạnh, tải mô hình, bảo trì và khả năng quan sát dữ liệu.

Tôi muốn trình bày những đánh đổi này thay vì quảng bá một khẩu hiệu “serverless”. Kiến trúc không cần máy chủ ứng dụng chạy liên tục có thể tiện lợi, nhưng các hàm vẫn cần năng lực tính toán, mô hình phải được lấy từ đâu đó và vẫn cần người bảo trì toàn bộ hệ thống.

Để theo dõi các phần khác nhau của dự án, đây là các kho mã nguồn: [PiperBot](https://github.com/fox3000foxy/piperbot), [API tổng hợp Vercel](https://github.com/fox3000foxy/piper-vercel) và [endpoint Discord Cloudflare](https://github.com/fox3000foxy/piper-interactions-worker). Lịch sử ngày 15 và 16 tháng 10, rồi đến ngày 14 tháng 11, cho thấy rõ kiến trúc không xuất hiện chỉ sau một đêm. Chính hành trình thử nghiệm đó mới là điều tôi quan tâm.
