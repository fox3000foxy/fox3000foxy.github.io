---
title: "Tôi đã thử hồi sinh các bộ lọc giọng nói của Discord"
description: "Một catalogue cũ tìm lại được trong tích tắc, 512 MB mô hình ONNX, một module native cần mổ xẻ, hàng giờ kiểm thử âm thanh và cuối cùng là Flamingo, một plugin Vencord làm sống lại những bộ lọc giọng nói đã biến mất của Discord."
date: 2026-12-09
tags: ["discord", "flamingo", "reverse-engineering", "cpp", "onnx", "vencord", "audio"]
author_pubkey: "MFkwEwYHKoZIzj0CAQYIKoZIzj0DAQcDQgAEoFS9I15CAZojXYc6NMqggEYGct9o9b3JnWdXWOtlzgs2lclmqw8adtWgXUeeBMRHvm5LoajQ+OcImaAyA8jwYA=="
author_sig: "jlmFHBzxrq8Ppy8QuouPbc5ZkN8wQjnXtA7ot2Cl/lRMLIXqyBZib+kQju+melqiXkhhTz1asy0N6wWyGgI0Yw=="
---

Vài ngày trước, tôi quay lại với một ý tưởng đã nằm trong đầu từ lâu: **tìm lại những bộ lọc giọng nói cũ của Discord**. Không đơn thuần là làm lại một giao diện giống chúng. Tôi muốn hiểu chúng vận hành thế nào và, nếu có thể, khiến chúng chạy trở lại.

![Giao diện lịch sử của bộ lọc giọng nói Discord, hình minh họa tham khảo lấy từ tài liệu của Discord](assets/flamingo/discord-historical-interface.png)

*Giao diện lịch sử của Discord, giữ lại làm tài liệu tham khảo trực quan. Đây không phải ảnh chụp plugin Flamingo hiện tại. Nguồn: [Discord Support](https://support.discord.com/hc/en-us/articles/30152512891543-How-to-Use-Voice-Filters-on-Discord).*

Để có bối cảnh, Discord từng thử nghiệm những bộ lọc biến đổi giọng nói theo thời gian thực. Một số là hiệu ứng âm thanh cổ điển, một số khác dùng mô hình neural. Trải nghiệm đó đã biến mất, nhưng tôi vẫn nhớ tiếng của các giọng đọc, các bản xem trước, và trên hết là những tập tin từng được chuyển tay quanh thời điểm ấy.

![Bộ lọc Flamingo: Vencord gửi khối microphone tới engine native để xử lý DSP hoặc backend MeanVC2 riêng.](assets/editorial/flamingo-architecture.svg)

*Đường MeanVC2 không khôi phục pipeline neural lịch sử của Discord.*


Tôi cứ nghĩ phần khó nhất sẽ là tìm lại các mô hình. Hoá ra đó mới chỉ là khởi đầu.

## Cuốn catalogue mà ta suýt bỏ lỡ

Ban đầu, chúng tôi đi tìm những tập tin ONNX mà mình biết là tồn tại, nhưng không có đúng URL cũng như một bản kê khai dùng được. Rồi chúng tôi tìm thấy một tin nhắn cũ chứa thông tin của một catalogue tháng 3 năm 2025. Chính cái đó đã mở khoá cả cuộc tìm kiếm.

Trong đó có các liên kết giữa giọng nói và mô hình, cùng những tham chiếu tới các tập tin Discord từng phân phối. Và bất ngờ: **vài URL vẫn còn hoạt động**.

Chúng tôi đã lấy được bốn mô hình:

| Mô hình | Dung lượng xấp xỉ | Công dụng |
| --- | ---: | --- |
| `asr_large` | 383 MB | Trích xuất đặc trưng của giọng nói |
| `pitch_small_3` | 11,6 MB | Ước lượng cao độ giọng |
| `energy_small_1` | 5,3 MB | Trích xuất thông tin năng lượng |
| `vocoder_large_2` | 112,4 MB | Tái tạo tín hiệu âm thanh |

Tổng cộng hơn **512 MB**. Chúng tôi đã thu hồi một phần lớn các mảnh ghép, nhưng chưa có cách lắp chúng lại cho đúng.

Tôi cũng muốn lưu lại các tham chiếu cùng dấu vân tay SHA-256 của chúng. Một số tập tin đã kiểm chứng được qua Wayback Machine, một số thì không. Mục tiêu là ghi chép lại những gì chúng tôi tìm được, chứ không phải giả vờ rằng việc lưu trữ là đầy đủ.

## Tìm lại engine gốc

Riêng các mô hình chưa đủ. Phải biết gọi chúng theo thứ tự nào, chuẩn bị âm thanh ra sao, xử lý state giữa hai block thế nào, và Discord chọn một bộ lọc theo cách nào.

Đi ngược lại các manifest cũ của `discord-datamining`, chúng tôi tìm thấy bản phân phối của module `discord_voice_filters` cho một client Windows của Discord. Bên trong: một tập tin native `.node`, ONNX Runtime, DirectML và JavaScript để nối với client.

Lúc này Ghidra mới vào chuyện. Chúng tôi bắt đầu disassemble và decompile module để hiểu các hàm, các hằng số và các đường xử lý. Dĩ nhiên đây không phải mã nguồn gốc: pseudo-C do decompiler sinh ra vẫn chỉ là một cách diễn giải nhị phân. Nhưng nó cho những điểm khởi đầu cực kỳ cụ thể.

Chúng tôi tìm lại được, trong số khác, các vector giọng nói, các constructor của hiệu ứng DSP, những tham chiếu tới bộ lọc dành cho dev và các state lặp đi lặp lại của vocoder. Vài cái tên ẩn trong nhị phân thậm chí không có trong catalogue đã biết. Điều đó không có nghĩa chúng từng được phân phối công khai, chỉ là chúng tồn tại trong phiên bản module này.

## Khoảnh khắc cuối cùng cũng nghe thấy gì đó

Chúng tôi dựng một engine kiểm thử đầu tiên với ONNX Runtime, rồi dùng các bản ghi tham khảo để tạo ra WAV. **Skye** là một trong những kết quả nghe được đầu tiên.

Nhưng một tập tin WAV tạo ra chưa phải là một lần tái tạo thành công. Nó có thể đúng thời lượng, giọng nghe ra vẫn nhận diện được, mà vẫn khác xa bộ lọc gốc. Vì thế chúng tôi bắt đầu so sánh các bản ghi, phổ, dạng sóng, và quan trọng nhất là lắng nghe kết quả.

Có những lúc khá phi lý. Một phiên bản của **Villain** phát được âm thanh, nhưng tiếng ra không giống cái chúng tôi nhắm tới. **Ghost** phức tạp hơn nhiều so với một cây reverb đơn thuần. **Space Bunny** trông gần gũi trên vài chỉ số, nhưng thế vẫn chưa đủ để chứng minh tương đương về cảm nhận. Và một vài phép so sánh bị sai lệch vì các bản ghi thậm chí không khớp về thời gian.

Nó nhắc tôi nhớ một điều: trong âm thanh, **benchmark không thay được đôi tai**. Một hệ số tương quan hay một phổ trung bình có thể khiến người ta phấn khích, nhưng nếu kết quả nghe sai, nó nghe sai.

## Tám hiệu ứng DSP và bảy giọng neural

Cuối cùng chúng tôi chốt lại công việc quanh **15 bộ lọc**: tám hiệu ứng DSP và bảy giọng neural. Với DSP, mục tiêu là dựng lại phần xử lý bằng C++, kèm các bài test tái lập được. Với giọng nói, còn phải lo chi phí mô hình, việc nạp, độ trễ và tính liên tục của âm thanh.

Chúng tôi có nhiều băn khoăn quanh tính tất định. Để so một hàm dựng lại với bản tham khảo, có được output y hệt từng bit rất có ích. Nhưng ép cứng vài hành vi nhân tạo trong engine cuối cùng lại có thể làm nghe kém đi. Nên chúng tôi tách yêu cầu của test khỏi yêu cầu của việc nghe thật.

Vấn đề hiệu năng cũng vậy. **RTF dưới 1** nghĩa là xử lý xong một giây âm thanh trong chưa đến một giây tính toán, nhưng không đảm bảo trải nghiệm live sẽ tốt. Các hiccup, quá trình khởi động, buffer và các chuyển tiếp giữa các block quan trọng ngang ngửa. Chúng tôi thử nghiệm với thread, preload mô hình và vài backend khác nhau.

## Vậy sao không làm hẳn một plugin Discord thật sự?

Đến một lúc, chỉ có WAV minh hoạ là không còn đủ. Tôi muốn chọn một bộ lọc ngay trong Discord, nghe bản xem trước của nó rồi dùng thật ở micrô.

Nên chúng tôi chuyển sang tích hợp **Vencord**. Điều đó đòi hỏi làm việc với phần thu PCM, việc bơm vào đường âm thanh, các tương tác với WebRTC, giao diện menu micrô, và một server native phụ trách xử lý sample.

Cú vung đầu tiên lớn nhất là chạy được các hiệu ứng DSP. Với các giọng neural, cuối cùng chúng tôi chọn một backend **MeanVC2** riêng thay vì phụ thuộc pipeline neural gốc của Discord. Đây là sự phân biệt quan trọng: dự án khôi phục trải nghiệm của các bộ lọc, nhưng engine neural hiện tại không phải bản sao y hệt engine lịch sử.

Chúng tôi cũng tự động hoá phần cài đặt: tải runtime đúng nền tảng, kiểm tra SHA-256, cài các tài nguyên cần thiết và tái sử dụng các tập tin đã có sẵn. Ý tưởng là đỡ phải yêu cầu người dùng tự tay chắp vá mọi mô hình và nhị phân trước lần chạy đầu tiên.

## Bug phút chót, đúng như thường lệ

Ngay trước khi phát hành, các giọng neural chạy ngon trên Windows, nhưng vài hiệu ứng DSP khiến server native thoát với **exit code 3**. Vấn đề không nằm ở Space Bunny.

Server cố nạp **Skye ngay từ lúc khởi động**, ngay cả khi ta chỉ cần một hiệu ứng DSP. Trong khi đó các mô hình neural cũ của Discord không còn được installer tải xuống nữa, vì các giọng đã chuyển sang MeanVC2. Kết quả: server tắt trước khi kịp xử lý một hiệu ứng nào.

Cách sửa cuối cùng khá đơn giản: đừng khởi tạo engine neural lịch sử trong server này nữa, và nạp DSP được yêu cầu đúng lúc nó được dùng. Loại bug nhìn thấy rõ ràng một khi đã tìm ra, nhưng có thể ăn rất nhiều thời gian khi cứ dòm trước vào cái bộ lọc đang hỏng.

## Thứ Bảy 5 tháng 12: khiến module gốc cất tiếng

Ngày thứ Bảy, chúng tôi dành phần lớn thời gian để trả lời một câu hỏi nghe có vẻ rất cơ bản: **làm sao lấy được output âm thanh từ đúng module Discord mà không cần Discord đứng cạnh?** Trên giấy, chỉ cần nạp cái `.node` và gọi các hàm nó expose. Thực tế, module đòi cả một môi trường Electron và các dependency native cụ thể.

Chúng tôi thử nhiều đường dưới Wine, mổ xẻ các lời gọi N-API, tìm cách khởi tạo catalogue và hiểu vì sao vài lần chạy tắt với exit code `-3`. Phải qua cả những thay đổi signature và một chế độ CPU mới có được môi trường dùng được. Mục tiêu không phải để phát hành nhị phân đã sửa đó, mà để dựng một **oracle**, tức một bản tham khảo để so với engine tương lai của chúng tôi.

Tín hiệu PCM đầu tiên không phải im lặng sau khi chọn Skye là một cột mốc thật sự. Nhưng output vẫn chưa đáng tin. Vài test vượt quá 10 ms tính toán cho một cửa sổ âm thanh 10 ms. Nghĩa là chúng tôi đang dồn nợ độ trễ. Và khi xử lý chạy bất đồng bộ, chỉ đo thời gian của lời gọi bên phía JavaScript thì chẳng kể lên được điều gì đáng kể.

Cuối cùng chúng tôi ghi lại cả tám hiệu ứng DSP gốc trên cùng một tập tin tham khảo, **Record 17**, bằng cách bơm module theo block 480 sample ở 48 kHz. Tức 10 ms âm thanh mỗi block. Để đảm bảo phần ghi, harness cố ý chừa 25 ms giữa các block. Các output nghe được, nhưng điều đó hoàn toàn không chứng minh ta có thể chạy chúng realtime.

Chi tiết tinh tế này quay lại xuyên suốt dự án: một tập tin âm thanh đúng chưa có nghĩa là ta đã có một engine sẵn sàng cho một cuộc gọi Discord.

## Những lần tái tạo đầu tiên: rất nhiều WAV, không ít ngõ cụt sai

Giai đoạn đầu, chúng tôi chủ yếu cố tái tạo một hiệu ứng mà tai nghe ra là nhận ra. **Robot**, mà chúng tôi còn gọi là DR01D, đi qua vài phiên bản trước khi có tiếng ra thuyết phục. Phiên bản thứ năm mới được chấp nhận qua phần nghe. Trong khi đó chúng tôi biết ngay trình sinh giả ngẫu nhiên và vài bộ cộng hưởng chưa phải của module native.

**Deep Fried** theo sau. Lần này thì gần như ngược lại: kết quả trông như chạy nhanh gọn, nhưng mức output rất cao. Trên WAV tham khảo, chúng tôi đo RMS khoảng 0,627 và đỉnh gần 0,99. Không lý tưởng nếu muốn giữ một dải dự phòng thoải mái trước khi clipping. Chúng tôi giữ nó lại như một nguyên mẫu chạy được, ghi chú rằng cần một lượt QA nữa.

**Cave** bắt đầu như một cây reverb độc lập viết bằng C++, theo cấu trúc kiểu Schroeder, với các delay line và các allpass diffuser. Nó cho đúng cảm giác giọng nói trong hang động mà người ta chờ đợi, nhưng hệ số và topology chính xác của engine Discord thì chưa được chứng minh. Phải thật sự tách bạch hai tuyên bố: "nghe giống Cave" và "chúng tôi đã port Cave".

**Megaphone** thì đi thẳng hơn. Chúng tôi so được một phiên bản có limiter và đạt xác nhận qua phần nghe. Ở mốc này, bốn DSP được coi là chạy được trong các nguyên mẫu của chúng tôi: Robot, Deep Fried, Cave và Megaphone.

Rồi đến lượt Ghost.

## Ghost, hay cách để lãng phí thời gian với một ý tưởng hay nhưng sai

Ban đầu tôi nghĩ có thể tiếp cận Ghost bằng delay điều biến, một chút diffusion và một cây reverb. Phiên bản đầu: tiếng ra chẳng dính dáng gì tới bản tham khảo. Chúng tôi thử một phiên bản hai thiên về phổ hơn, với FFT, bộ nhớ các magnitude và các phase ngẫu nhiên. Vẫn không xong.

Nên chúng tôi quay lại Ghidra. Đường xử lý thật dùng các dải bộ nhớ phổ, các state nội bộ, và một logic phức tạp hơn hẳn cái reverb ban đầu tôi tưởng tượng. Song song, chúng tôi tự hỏi liệu bản ghi "native" của chúng tôi có thật sự áp đúng bộ lọc vào đúng session hay không. Lần audit đầu tiên của harness khiến ta nghĩ là không. Một test baseline chạy riêng với Ghost về sau cho thấy việc chọn bộ lọc đúng là thay đổi output. Vậy là phải sửa cách chúng tôi hiểu dữ liệu, chứ không phải xoá bỏ thí nghiệm.

Đó là một ví dụ khá đại diện cho những ngày như thế. Ta tiến lên, đặt ra một giả thuyết, một test có vẻ xác nhận nó, rồi một test được kiểm soát tốt hơn buộc phải xem lại kết luận. Cuối cùng tôi quyết định dồn Ghost lại, hoàn tất các bộ lọc khác trước, rồi quay lại sau.

## Space Bunny và Tunetron: khi hai cái phổ kể hai câu chuyện khác nhau

**Space Bunny** và **Tunetron** đặt ra một bài khác: làm sao biết tiếng ra của chúng tôi thật sự gần bản gốc khi các bản xem trước chính thức không dùng cùng một giọng hay cùng một câu với các test của chúng tôi? So thẳng phổ trung bình của chúng với nhau nghe rất cám dỗ, nhưng sẽ cho một kết luận mong manh.

Nên chúng tôi ghi các output native trên **đúng Record 17**, với một baseline và các session tách riêng. Chênh lệch rất rõ rệt. Với Tunetron, trong dải 500 đến 1 000 Hz, tiếng ra C++ chứa khoảng 9,89 % năng lượng so với 40,05 % ở bản ghi native. Với Space Bunny, độ tương quan giữa các envelope RMS đạt 0,9647 trên phép so này, con số khả quan hơn nhiều. Nhưng ngay cả giá trị đẹp đó vẫn chưa đủ để nói hai giọng nghe như nhau.

Chúng tôi cũng cố tìm lại các hành vi nội bộ, như các biến thiên cao độ và các phần xử lý reverb. Những bản triển khai đầu có các giả định mà ta không thể gán chắc chắn cho Discord. Chúng được giữ lại như những thử nghiệm, chứ không được nâng cấp nhân tạo thành bản chính thức.

## Đổi phương pháp: từ "nghe giống" tới bit chính xác

Một trong những chuyển hướng lớn nhất là làm việc trên các hàm native được tách riêng thay vì so sánh hai engine âm thanh lớn từ đầu tới cuối. Chúng tôi dựng các harness tất định, khoá seed và đồng hồ, ghi các state nội bộ, và so các mảng `float32` **từng bit một**.

Nghe có vẻ quá đà với mấy bộ lọc giọng nói, nhưng nó cực kỳ hiệu quả để khoét đúng một lỗi cụ thể. Khi một FFT cho ra 12 288 giá trị giống hệt trên 12 288, ta biết không cần đi tìm vấn đề ở FFT đó. Khi sự lệch nhau bắt đầu sau một phép nhân hay một lần hiệu chỉnh envelope, ta biết phải dòm đâu.

Nhật ký nhờ thế ghi lại vài chứng nhận trên các corpus được kiểm soát: Tunetron, Deep Fried, Cave, rồi vài mảnh của Ghost và Villain. Với Ghost, trước tiên chúng tôi thu được **110 927 giá trị giống hệt trên 113 664** ở một bước điều biến. Các khác biệt còn lại là **các số không có dấu của IEEE 754**. Khi giữ đúng thứ tự các phép toán, chúng tôi lên tới 113 664 trên 113 664.

Về kỹ thuật thì fascinating thật, nhưng nó kéo theo một câu hỏi: ta có nhất thiết phải giữ một phép nhân với số không nếu nó không đổi tiếng? Với engine tham khảo thì có, vì nó hữu ích cho việc test. Với bản tối ưu thì chưa chắc, miễn là kiểm tra rằng hành vi và chất lượng không thoái trào. Nên chúng tôi phân tách **bản tham khảo bit-exact** và **engine tối ưu**.

Các xác nhận chính xác luôn gắn với những điều kiện cụ thể: 48 kHz, block 480 sample, seed và đồng hồ bị khoá, đôi khi cả các bảng khởi tạo được ghi lại. Đó không phải bằng chứng rằng mọi sample rate và mọi cấu hình đều y hệt Discord.

## Villain: một bộ phát hiện cao độ ẩn sau cái tiếng ra

Villain là ví dụ tốt cho những gì phương pháp vừa rồi mang lại được. Các phiên bản đầu còn cách bản tham khảo một trời một vực. Thay vì tiếp tục vá các equalizer, chúng tôi cô lập bộ phát hiện cao độ, các bộ lọc IIR của nó, phần tìm pic, bộ điều khiển và pitch shifter.

Chúng tôi nhận ra thứ tự các phép toán quan trọng ngay cả trong những chi tiết số học thực. Một biểu thức tương đương về mặt toán học có thể cho các bit khác nhau, vì compiler hay decompiler nhóm các phép nhân theo cách khác. Sau khi sửa các điểm đó, các phép so sánh ở các bước FFT, magnitude, envelope và bộ điều khiển bắt đầu khớp.

Nhật ký cuối cùng ghi được **30 720 sample giống hệt trên 30 720**, rồi **245 760 trên 245 760** cho một corpus dài với bộ điều khiển chạy tự động. Đó là một chứng cứ vững trên các test này, nhưng không vì thế mà tuyên bố chúng tôi đã chứng nhận mọi input có thể có.

## Các giọng neural: bốn mô hình, rất nhiều state, và một bài toán độ trễ nghiêm túc

Với các giọng neural, pipeline gốc thuộc về một giống loài khác. Các mô hình không cùng làm việc trên những cửa sổ hay những tần số như nhau. Phải trích xuất đặc trưng, ước lượng cao độ và năng lượng, dựng các input cho vocoder, và duy trì state của nó từ lần gọi này sang lần gọi khác.

Nhật ký ghi chú, trong số khác, **54 state tuần hoàn** cho vocoder cùng các cửa sổ đặc trưng phải đồng bộ với nhau. Một lỗi lệch pha giữa các block có thể cho ra một tập tin âm thanh nghe được, trong khi âm thầm hỏng các chuyển tiếp hoặc đổi cả màu giọng.

Cả bảy giọng được khai thác cùng các embedding của chúng. Những tiếng ra đầu tiên có giá trị về mặt nghiên cứu, nhưng chưa có xác nhận tổng quát nào về độ trung thực. Với các bản dùng thật, chúng tôi về sau thử nghiệm một backend khác, dựa trên **MeanVC2**. Chính nó được chọn cuối cùng cho các giọng neural của plugin đã phát hành.

Về hiệu năng, chúng tôi thử nhiều cấu hình: ONNX preload, số thread, WebAssembly, WebGPU và server native. Vài thử nghiệm có thông lượng dưới realtime, vài cái thì không. Trong các thí nghiệm của chúng tôi, WebGPU xuống được khoảng 0,6 RTF trên một cấu hình Windows, trong khi WASM đôi lúc vượt 2 RTF. Các con số này phụ thuộc máy, mô hình và quy trình đo; chúng không phải benchmark phổ quát.

![So sánh thực nghiệm các spectrogram thực hiện trong quá trình nghiên cứu âm thanh](assets/flamingo/spectrogram-experiment.png)

*So sánh phổ rút ra từ các thí nghiệm nghiên cứu. Nó minh hoạ phương pháp phân tích, chứ không phải bằng chứng về độ trung thực của mọi bộ lọc.*

Cái gây bực nhất là một RTF trung bình đẹp cũng không ngăn được các vụ ngắt tiếng ở đầu bản ghi. Chúng tôi từng có những tập tin không mất sample nào mà vài giây đầu lại nhấp nhô, và những phiên bản nhanh mà tiếng ra lại đều tăm tắp hơn chính bản xem trước cũ. Điều đó đẩy chúng tôi dòm vào buffer, crossfade, state bền vững và preload, thay vì đơn giản tìm cách chạy các mô hình nhanh hơn.

## Chủ Nhật 6 và Thứ Hai 7: biến phòng thí nghiệm thành plugin Vencord

Từ điểm đó, chúng tôi mới thật sự bắt tay vào dựng giao diện và tích hợp. Kho Git kể lại một chuỗi thay đổi khá dày: menu ngữ cảnh của micrô, lưới bộ lọc, thẻ giọng nói, chân dung, gradient, icon, nghe thử, các chỉ báo lựa chọn và cập nhật cài đặt Discord.

Tôi muốn tìm lại tinh thần của giao diện lịch sử, chứ không phải bê nguyên xi mười lăm cái nút vào màn hình. Nên chúng tôi làm lại lưới, màu gắn với từng giọng, cách xếp chân dung nhô nhẹ ra khỏi thẻ, và các trạng thái lựa chọn. Mỗi chi tiết đều có trọng lượng của nó: ngôi sao trên micrô chỉ được hiện khi một bộ lọc đang được chọn, menu bên phải phải refresh tức thời, và các cài đặt tính toán thì không có cửa đứng trong menu ngữ cảnh của micrô.

Vấn đề lớn nhất vẫn là tiếng. Vencord sửa được giao diện, nhưng **bơm PCM đã xử lý vào một cuộc gọi Discord** thì khó hơn hẳn. Chúng tôi khai thác các voice connection, các callback ghi âm thô, các điểm vào WebRTC và các cơ chế lọc media. Vài thử nghiệm lấy được sample nhưng không bơm lại được vào đúng đường âm thanh. Vài cái khác phá luôn camera hay screen share.

Nên chúng tôi đi tới đi lại nhiều vòng giữa các engine âm thanh, với một ràng buộc rất đơn giản: một bộ lọc giọng nói không được phá phần còn lại của một cuộc gọi Discord. Phiên bản cuối của plugin dùng WebRTC theo mặc định trong cấu hình đã test.

## Thứ Hai 7: khiến engine cài được mà không phải làm gì bằng tay

Ban đầu, chạy được engine đồng nghĩa với việc phải biết đúng đường dẫn, các mô hình, các bảng DSP và các dependency. Chấp nhận được nếu thí nghiệm trên Stella, còn với ai clone repo về Windows thì không.

Nên chúng tôi thêm các build đa nền tảng trong GitHub Actions, các bản nén có phiên bản và một tập tin `SHA256SUMS`. Plugin tự tải runtime theo hệ điều hành và kiểm tra các tập tin. Nó còn kéo về các bảng cần cho các DSP. Về sau, chúng tôi tích hợp luôn phần cài các tài nguyên MeanVC2 và các dependency của chúng.

Điều đó chưa làm Flamingo cài được bằng một cú click: vẫn phải biên dịch Vencord cùng *userplugin*. Nhưng ít nhất, một khi plugin đã có mặt, không ai phải tự tay đặt từng mô hình ONNX vào đúng thư mục nữa.

## Thứ Ba 8: những cây số cuối luôn là những cây số dài nhất

Ngày thứ Ba, chúng tôi chủ yếu gia cố những gì đang chạy rời rạc. Menu có thể đẹp và engine có thể tạo WAV ngon mà hai thứ vẫn chưa chạy cùng nhau trong một cuộc gọi thật.

Chúng tôi làm phần liên tục của monitoring, chọn micrô, xử lý các block âm thanh, giữ state của các bộ lọc và quản lý lỗi. Backend MeanVC2 được nối vào lúc khởi động plugin và vào các cuộc gọi âm thanh. Chúng tôi cũng thử hẳn một ứng dụng desktop riêng, nhưng nó dừng ở mức bản xem trước, chưa có micrô ảo hoàn chỉnh.

Một nguồn rắc rối khác là khoảng cách giữa runtime native và engine neural. Các bộ lọc DSP chạy được trong khi các giọng gãy vì một môi trường Python hay một mô hình còn thiếu, và ngược lại. Cuối cùng chúng tôi tách các process để tránh việc đổi bộ lọc lại kéo theo những lần khởi tạo lại vô ích.

Cũng ở đây chúng tôi bắt đầu coi các thông báo lỗi như một tính năng thật sự. Chữ "Neural backend not connected yet" chưa đủ để biết vấn đề nằm ở một lượt tải xuống, một session ONNX hay ở chính process. Cần các diagnostic dùng được, chứ không phải một cái nút bấm vào thì chẳng làm gì.

## Thứ Tư 9: release, rồi cú crash cuối cùng

Sáng thứ Tư, chúng tôi cuối cùng cũng có một bản tích hợp chạy được trên Windows. Các giọng neural qua được, giao diện phản hồi, tài nguyên tự cài. Nhưng đến lúc kiểm tra các DSP, Space Bunny làm server native thoát với exit code 3.

Sau khi soi phần khởi động, chúng tôi tìm ra cái dependency ẩn: server DSP vẫn khởi tạo Skye với các mô hình cũ của Discord, trong khi plugin giờ dùng MeanVC2 cho các giọng. Chúng tôi bỏ cái khởi tạo thừa đó, giữ lại các hiệu ứng DSP và build lại các nhị phân.

Release **v1.0.1** sau đó được phát hành cùng các bản nén cho Windows, Linux và macOS, các tài nguyên MeanVC2 và các tổng kiểm tra. Plugin được test lại trên Windows, rồi công bố công khai.

Xét cho cùng, năm ngày đó không phải là viết mười lăm bộ lọc và một giao diện trong một hơi. Chúng tôi đan xen giữa thu hồi archive, reverse engineering, đo đạc, lắng nghe, bỏ nguyên mẫu, sửa các tầng thấp, test dưới Wine, tích hợp Discord và đóng gói. Và vẫn còn những hướng để mở. Chính điều đó khiến dự án này đáng để kể lại.


## Flamingo v1.0.1

Ngày **9 tháng 12 năm 2026**, chúng tôi phát hành [Flamingo v1.0.1](https://github.com/fox3000foxy/Flamingo/releases/tag/v1.0.1), với engine native và plugin Vencord đều có tài liệu. Repo là công khai: [fox3000foxy/Flamingo](https://github.com/fox3000foxy/Flamingo).

Đây không phải một plugin chính thức của Discord, cũng không phải lời bảo đảm rằng mỗi bộ lọc giống bit cho bit với bản năm 2025. Plugin Vencord hiện được cài dưới dạng *userplugin* để biên dịch cùng Vencord, chứ không phải một extension độc lập cài bằng một cú click. Và các mô hình neural dùng backend MeanVC2 của chúng tôi.

Nhưng kết quả thì ở đó: chúng tôi đi từ ký ức về những bộ lọc đã mất và một catalogue cũ tới một dự án C++ với các hiệu ứng âm thanh, các giọng nói, một giao diện và các release đa nền tảng.

Cái khiến tôi ấn tượng nhất thậm chí không phải lượng code viết ra trong vài ngày. Mà là số lần chúng tôi phải quay về với bằng chứng: một hash, một manifest, một lời gọi native, một tập tin WAV, một phép đo, một lần test trên Windows. Không có những thứ đó, dễ lắm chúng tôi đã nhầm lẫn giữa "nó phát ra âm thanh" với "chúng tôi đã tìm lại cách vận hành gốc".

Vẫn còn nhiều việc để làm: nâng độ trung thực âm học, giảm độ trễ, gia cố các test và tiếp tục hiểu các chi tiết của engine lịch sử. Nhưng đối với một phiên bản đầu tiên dùng được, đó đã là một bước dài đáng kể.

---

*Nguồn kỹ thuật: [repo Flamingo](https://github.com/fox3000foxy/Flamingo), [release v1.0.1](https://github.com/fox3000foxy/Flamingo/releases/tag/v1.0.1), [manifest lịch sử của module](https://github.com/xhyrom/discord-datamining/blob/a93b84477393985cdee4e32d15998b2b278cd238/data/client/channels/stable/host/modules/discord_voice_filters/info.json). Các mô hình và tài nguyên lịch sử vẫn chịu sự ràng buộc của bản quyền của các chủ sở hữu tương ứng.*
