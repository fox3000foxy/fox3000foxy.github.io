---
title: "Voracle: chuyển đổi giọng nói ngay trên thiết bị, từ phòng thí nghiệm đến Android và Chromium"
description: "Tôi đã phát triển các nghiên cứu âm thanh với Flamingo thành dự án chuyển đổi giọng nói cục bộ dùng MeanVC2, Vocos, Android và Chromium như thế nào."
date: 2026-12-09
tags:
  - audio
  - android
  - chromium
  - wasm
  - cpp
  - open-source
authors:
  - fox3000foxy
author_pubkey: "MFkwEwYHKoZIzj0CAQYIKoZIzj0DAQcDQgAEoFS9I15CAZojXYc6NMqggEYGct9o9b3JnWdXWOtlzgs2lclmqw8adtWgXUeeBMRHvm5LoajQ+OcImaAyA8jwYA=="
author_sig: "KMIDnX3QVOEciggyGhGrlxPOVzOKosCU+ScuMqoF81K0eycvnPIB4QRtXcWiU7wyAK6FpG4feFWHTOlHbkbyAA=="
---

Nhìn từ bên ngoài, bộ lọc giọng nói có vẻ đơn giản: chọn một giọng, nói, âm thanh thay đổi. Nhưng giữa một mô hình tạo ra tệp WAV và quá trình chuyển đổi mượt mà theo thời gian thực là rất nhiều thứ cần đồng bộ: tần số lấy mẫu, cửa sổ xử lý, trạng thái lặp lại của mô hình, bộ đệm, thiết bị âm thanh và giới hạn của nền tảng.

[Voracle](https://github.com/fox3000foxy/Voracle) là dự án của tôi để khám phá việc chuyển đổi giọng nói ngay trên thiết bị, trên Android và trong Chromium. Dự án dựa trên công trình nghiên cứu tôi đã kể trong [bài viết về Flamingo](/blog/comment-j-ai-reconstruit-les-filtres-vocaux-discord), nhưng cần phân biệt rõ hai dự án. Flamingo tìm cách khôi phục và tích hợp các bộ lọc giọng nói liên quan đến Discord. Voracle là ứng dụng chuyển đổi giọng nói cục bộ, với engine MeanVC2 và bộ tổng hợp âm thanh Vocos trong phiên bản được mô tả ở kho mã nguồn công khai.

Sự khác biệt này rất quan trọng. Việc dùng lại ý tưởng, phương pháp kiểm thử hoặc kinh nghiệm từ một dự án không có nghĩa là mô hình, giọng nói và pipeline giống hệt nhau. Tôi muốn giới thiệu Voracle dựa trên những gì nó thực sự làm và những phần còn đang thử nghiệm, thay vì gán cho nó độ trung thực mà dự án không tuyên bố.

## Mục tiêu: giữ quá trình xử lý trên thiết bị

![Pipeline Voracle cục bộ: khối microphone qua tiền xử lý, MeanVC2, Vocos và bộ đệm đầu ra.](assets/editorial/voracle-architecture.svg)

*Android và Chromium chia sẻ các bước chung nhưng có đường âm thanh riêng.*


Cam kết cốt lõi của Voracle là quá trình suy luận âm thanh diễn ra cục bộ. Micro cấp âm thanh cho engine được cài trên thiết bị; các mẫu âm thanh đã biến đổi được gửi đến chức năng theo dõi âm thanh hoặc đầu vào âm thanh mà nền tảng hỗ trợ.

Điều này tránh phải gửi từng khối giọng nói đến máy chủ từ xa để chuyển đổi. Cách làm này hữu ích cho độ trễ, thử nghiệm ngoại tuyến trên Android và hạn chế việc truyền âm thanh. Tuy nhiên, điều đó không có nghĩa là không cần tải gì: trong tiện ích mở rộng Chromium, mô hình được tải ở lần sử dụng đầu tiên và lưu trong bộ nhớ đệm đã xác minh của trình duyệt.

Mô hình tổng quát của luồng xử lý như sau:

```text
Microphone
   |
   v
capture audio et blocs continus
   |
   v
prétraitement et extraction de caractéristiques
   |
   v
conversion MeanVC2 avec profil de voix
   |
   v
vocodeur Vocos et reconstruction
   |
   v
buffer de sortie -> monitoring ou périphérique virtuel compatible
```

Chuỗi xử lý có thể thay đổi tùy ứng dụng khách. Engine Android native, tiện ích mở rộng Chromium và studio Web thử nghiệm không nhất thiết dùng cùng bộ lọc, bộ đổi tần số lấy mẫu hay chiến lược đệm. Dùng chung kiến trúc không có nghĩa hành vi giống nhau đến từng bit.

## Công việc bắt đầu từ Flamingo

Trong [bài viết về Flamingo](/blog/comment-j-ai-reconstruit-les-filtres-vocaux-discord), tôi mô tả những khó khăn khi tìm hiểu các bộ lọc âm thanh, so sánh đầu ra và biến một thử nghiệm nghiên cứu thành tích hợp có thể sử dụng. Một trong những bài học quan trọng nhất là kết quả âm thanh nghe có vẻ đúng chưa đủ chứng minh hệ thống hoạt động theo thời gian thực hoặc tái tạo chính xác một bản tham chiếu.

Một tệp WAV có thể nghe hợp lý nhưng lại có độ lệch giữa các khối. Một benchmark có thể cho thấy thời gian trung bình tốt nhưng khi phát lại vẫn xuất hiện gián đoạn. Âm thanh có nét tương đồng khi nghe có thể rất đáng chú ý, nhưng điều đó không chứng minh rằng ta đã tái tạo bản triển khai ban đầu.

Voracle tiếp nối sự thận trọng về phương pháp này, nhưng không tiếp tục khôi phục pipeline mạng nơ-ron gốc của Discord. Các cấu hình giọng và mô hình MeanVC2/Vocos tạo thành một backend riêng. Vai trò của dự án là cung cấp chức năng chuyển đổi giọng nói có thể dùng trong giới hạn của các nền tảng hỗ trợ, chứ không khẳng định từng giọng đều tương ứng chính xác với một bộ lọc cũ.

## Vì sao chọn Android và Chromium?

Tôi đặc biệt thích các dự án giúp mọi người tiếp cận trải nghiệm âm thanh mà không buộc ai cũng phải cài một máy chủ Python phức tạp. Android và Chromium cung cấp hai môi trường rất khác nhau để thực hiện điều đó.

Trên Android, engine C++ được tích hợp vào ứng dụng. README mô tả việc thu âm mono ở 48 kHz theo các khối 20 ms, suy luận bằng CPU và dùng một dịch vụ chạy nền để duy trì luồng âm thanh khi trạng thái hoạt động thay đổi. Ứng dụng có thể phát theo dõi kết quả ngay trên thiết bị. Ứng dụng cũng cung cấp các cài đặt ảnh hưởng đến xử lý và phát lại, như âm lượng, tham số chuyển đổi và giảm nhiễu tùy phiên bản.

Trong Chromium, tiện ích mở rộng có thể đóng vai trò micro ảo ở cấp trình duyệt đối với các trang cho phép chọn rõ đầu vào âm thanh. Đây không phải thiết bị toàn hệ thống. Cần giải nén tiện ích vào một vị trí ổn định, bật chế độ nhà phát triển để tải tiện ích, cấp quyền dùng micro rồi chọn Voracle trên trang cần dùng. Khả năng tương thích còn tùy thuộc vào trang web và cách trang đó liệt kê các đầu vào âm thanh.

Những chi tiết này có thể kém hấp dẫn hơn sơ đồ mô hình, nhưng chúng quyết định liệu người dùng có thực sự dùng được dự án hay không. “Hoạt động trong trình duyệt” không có nghĩa là “hoạt động trong mọi ứng dụng trên máy tính”.

## Các khối âm thanh và tính liên tục

Âm thanh trực tiếp đến liên tục, nhưng mô hình xử lý theo các cửa sổ rời rạc. Cần tích lũy đủ mẫu để tạo thành một cửa sổ, giữ trạng thái qua các lần gọi và dựng lại đầu ra sao cho không tạo cảm giác bắt đầu lại ở mỗi khối.

Trong mã xử lý âm thanh của Voracle, luồng trên trình duyệt dùng AudioWorklet để thu và phát lại các mẫu. Công việc chuyển đổi được chuyển sang một worker, còn bộ đệm vòng hấp thụ chênh lệch nhịp giữa đầu vào và đầu ra. Worklet theo dõi, trong số những thứ khác, tình trạng thiếu dữ liệu, mẫu bị mất và lượng âm thanh đang chờ.

Bộ đệm trước là một sự đánh đổi. Nếu quá ngắn, một lần suy luận hơi chậm có thể gây thiếu dữ liệu và tạo khoảng ngắt nghe được. Nếu dài hơn, việc phát lại ổn định hơn nhưng độ trễ tăng. Điều chỉnh tốc độ một chút có thể giúp bộ đệm trở về mức mục tiêu, nhưng không thể thay thế suy luận đủ nhanh hoặc cách xử lý bảo toàn đúng ranh giới giữa các khối.

Engine cũng giữ thông tin xuyên suốt nhiều lần gọi: bộ nhớ đệm của mô hình, ngữ cảnh âm thanh gần đây, phần chồng lấn giữa các cửa sổ và trạng thái vocoder. Đặt lại chúng quá thường xuyên có thể phá vỡ tính liên tục. Ngược lại, giữ chúng không nhất quán có thể trộn lẫn hai phiên hoặc hai cấu hình. Đây là một lý do khiến việc đổi giọng, mô hình hoặc tham số cần được xử lý như một bước chuyển tiếp của pipeline, chứ không chỉ là đổi nhãn trong giao diện.

## RTF: hữu ích nhưng chưa đủ

Để đo hiệu năng âm thanh, tôi sử dụng RTF, tức *Real-Time Factor*. Cách tính là chia thời gian tính toán cho thời lượng âm thanh được xử lý. RTF bằng 0,5 nghĩa là một giây âm thanh cần khoảng nửa giây tính toán trong điều kiện đo. Thông thường cần RTF dưới 1 để theo kịp thời gian thực, nhưng đó không phải bảo đảm rằng trải nghiệm nghe sẽ mượt mà.

Cần tính đến độ trễ trước mẫu đầu tiên, phân bố thời gian xử lý, bộ đệm trước, các lần runtime tạm dừng và tác vụ đồng thời trên điện thoại. Engine có RTF trung bình 0,8 vẫn có thể gặp những đợt xử lý đột biến vượt quá thời gian sẵn có cho một khối. Điểm số tốt trên toàn bộ tệp cũng không cho biết ứng dụng hoạt động ra sao khi màn hình tắt hoặc hệ thống điều phối quyền dùng micro.

Máy chủ native cung cấp số đo thời gian xử lý và RTF cho các khối âm thanh, giúp quan sát những hiện tượng này. Các con số phụ thuộc vào mô hình, số bước, thiết bị và cấu hình. Vì vậy, tôi không xem chúng là lời hứa phổ quát rằng “chuyển đổi thời gian thực trên mọi điện thoại”.

Tính liên tục cũng là một đặc tính cảm nhận. Cần nghe cách bắt đầu từ của từ, khoảng lặng, thay đổi cao độ và chuyển tiếp giữa các khối. Đây chính là kiểu sắc thái mà tôi đã học được cách xem trọng qua những thử nghiệm trong Flamingo.

## Thử nghiệm WASM: một hướng đi, không phải bảo đảm tương đương

Kho mã nguồn cũng có công việc liên quan đến một studio WebAssembly. Hướng này rất thú vị vì có thể chạy các đồ thị ONNX trong trình duyệt mà không cần cách cài native thông thường. Studio nạp một worker riêng, chạy các bước của mô hình rồi kết nối kết quả với giao diện theo dõi âm thanh.

Tuy nhiên, tài liệu của kho nói rõ biến thể này đang ở giai đoạn thử nghiệm. Bộ lọc đầu vào và cách đổi tần số lấy mẫu đầu ra không giống engine native, và chưa xác minh được tính tương đương âm thanh với engine đó. Probe WASM có thể chạy riêng nhiều đồ thị với đầu vào tổng hợp và kiểm tra xem đầu ra có phải là số hữu hạn hay không. Điều này xác nhận rằng trong bài kiểm tra đó, các đồ thị tạo ra những con số có thể sử dụng. Chỉ riêng điều này không xác thực được một quy trình chuyển đổi hoàn chỉnh, độ trung thực âm học hay trải nghiệm dùng micro trực tiếp giống hệt engine C++.

Đây là điểm tôi luôn muốn nhấn mạnh: “mô hình chạy được bằng WASM” là một bước; “toàn bộ pipeline hoạt động như bản native” lại là chuyện khác. Cần kết nối trạng thái luồng, đổi tần số lấy mẫu, tái tạo bằng vocoder, bộ đệm và các bộ dữ liệu âm thanh kiểm soát được trước khi có thể đưa ra kết luận rộng hơn.

## Giới hạn micro ảo trên Android

Android có thêm một ràng buộc dễ thấy hơn: hệ thống kiểm soát quyền truy cập micro và điều phối giữa các ứng dụng. Ứng dụng có thể thu âm và phát lại cục bộ, nhưng việc đưa micro ảo vào một ứng dụng khác không phải năng lực chung được hỗ trợ giống nhau trên mọi thiết bị.

Kho mã nguồn mô tả một phương thức micro ảo thử nghiệm cho một số thiết bị Samsung, dùng Shizuku và thao tác rõ ràng để kích hoạt rồi bắt đầu luồng. Ngay cả trong bối cảnh đó, Android vẫn có thể điều phối các phiên thu âm theo cách ngăn việc thu đồng thời. README cảnh báo rằng phương thức này không được bảo đảm trên mọi thiết bị có vẻ tương thích.

Do đó, không nên mô tả tính năng này như một đầu ra âm thanh toàn hệ thống phổ quát. Theo dõi âm thanh cục bộ là một chức năng riêng. Phương thức micro ảo vẫn đang thử nghiệm, phụ thuộc vào thiết bị và chính sách thu âm của thiết bị, đồng thời không loại bỏ những hạn chế đó. Nên dùng tai nghe khi thử theo dõi âm thanh để tránh âm thanh phản hồi.

## Mô hình, bộ nhớ đệm và phân phối

Mô hình chiếm một phần quan trọng trong trải nghiệm. Lần đầu sử dụng tiện ích mở rộng Chromium, ứng dụng tải khoảng 176 MiB mô hình từ GitHub. Sau đó, các tệp được tái sử dụng từ bộ nhớ đệm cục bộ và dấu vân tay của chúng được xác minh. Cách này tiện hơn việc yêu cầu người dùng tự tải từng mô hình, nhưng đi kèm một lần tải ban đầu khá lớn.

Phiên bản Android được phát hành đóng gói mô hình trong APK nên có thể hoạt động ngoại tuyến sau khi cài đặt. Sự tiện lợi này làm tăng dung lượng gói. Khi tự biên dịch từ mã nguồn, cần chuẩn bị mô hình và embedding mà engine yêu cầu. Đồ thị, giọng đọc, embedding và thư viện bên thứ ba có thể có giấy phép khác nhau: cần kiểm tra thông báo giấy phép trước khi phân phối lại tệp.

Kho công khai cung cấp mã nguồn của engine native, ứng dụng Android, tiện ích mở rộng Chromium, danh mục và các thử nghiệm Web. Kho cũng mô tả những lưu ý khi phát hành và giới hạn tương thích. Tôi cho rằng điều quan trọng là không nhầm khả năng tiếp cận phần mềm với quyền tự động phân phối lại mọi trọng số mô hình.

## Những gì đã phát hành và những gì vẫn đang được khám phá

Voracle được phát hành công khai và có hướng dẫn cài đặt cụ thể cho Android và Chromium. Có thể xem kho mã nguồn và các bản phát hành trên [GitHub](https://github.com/fox3000foxy/Voracle). Điều đó không biến mọi hướng thử nghiệm có trong cây làm việc thành tính năng đã được xác thực.

Bản Chromium đã phát hành có thể dùng micro ảo ở cấp trình duyệt, với các giới hạn về lựa chọn và tương thích đã nêu. Ứng dụng Android cung cấp chức năng chuyển đổi và theo dõi cục bộ trên các thiết bị mục tiêu; APK ban đầu được ký để gỡ lỗi, không phải gói Play Store đã ký cho môi trường sản xuất. Tính năng định tuyến ảo trên Samsung vẫn là thử nghiệm có điều kiện.

Studio WASM độc lập cũng được ghi rõ là thử nghiệm. Các probe chạy từng đồ thị riêng không phải kiểm chứng toàn bộ pipeline. Các biến thể native và WASM không đương nhiên có cùng chất lượng, độ trễ hay hành vi bộ đệm.

Tôi muốn phân biệt rõ những điều này. README tách bạch tính năng đã phát hành với công việc đang triển khai sẽ giúp mọi người có cơ sở tốt hơn để thử nghiệm, đóng góp hoặc chọn giải pháp khác. Điều đó kém ngoạn mục hơn một lời hứa tuyệt đối, nhưng hữu ích hơn nhiều.

## Một thử nghiệm cục bộ vẫn đang tiếp diễn

Điều tôi thích ở Voracle là thử thách đưa một chuỗi xử lý âm thanh hiện đại vào các môi trường sử dụng hằng ngày. Ta có thể nghiên cứu các thành phần, thử engine native, so sánh ứng dụng Android và xem xét các thử nghiệm trên trình duyệt. Các quyết định không bị che giấu sau một API chuyển đổi từ xa: chúng nằm trong mã nguồn công khai, và quá trình suy luận chính diễn ra cục bộ.

Dự án không xóa bỏ các đánh đổi. Mô hình chiếm nhiều dung lượng, điện thoại có tài nguyên hạn chế, trình duyệt đặt ra quy tắc thu âm và Android vẫn kiểm soát micro. Dịch vụ lưu trữ và lượt tải cũng có giới hạn; “mã nguồn mở” không có nghĩa là “hạ tầng vô hạn” hay “mọi mô hình đều không kèm điều kiện”.

Với tôi, tầm nhìn này vẫn đầy động lực: giúp việc chuyển đổi giọng nói dễ tiếp cận hơn, giữ quá trình xử lý cục bộ nhiều nhất có thể và ghi lại chính xác những gì thực sự hoạt động. Kinh nghiệm từ Flamingo là một nền tảng học hỏi quý giá, nhưng Voracle hiện là một dự án riêng với engine, giao diện và giới hạn của chính nó.

Mã nguồn, tài liệu và các bản phát hành nằm tại [fox3000foxy/Voracle](https://github.com/fox3000foxy/Voracle). Để tìm hiểu điểm khởi đầu cho nghiên cứu âm thanh của tôi, hãy xem thêm [bài viết về Flamingo](/blog/comment-j-ai-reconstruit-les-filtres-vocaux-discord).
