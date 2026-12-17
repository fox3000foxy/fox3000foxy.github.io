---
title: "Mình đã thử đưa sự hỗn loạn của con người vào phương trình"
description: "Vài công thức toán học, tính ngẫu nhiên và những khiếm khuyết có thể khiến một vật thể ảo trông như có tính cách như thế nào"
date: 2026-12-17
tags: ["balade", "mathematics", "psychology", "javascript", "research"]
author_pubkey: "MFkwEwYHKoZIzj0CAQYIKoZIzj0DAQcDQgAEoFS9I15CAZojXYc6NMqggEYGct9o9b3JnWdXWOtlzgs2lclmqw8adtWgXUeeBMRHvm5LoajQ+OcImaAyA8jwYA=="
author_sig: "5nlaPPz3qAjgHXB35xzhPjEzw/SuNzcV43GCrWVWuqsJd9etQU5wzjbTQd+w5vCmVW6p4olTSriZOUGUc8BkvQ=="
---

Di chuột từ đầu này sang đầu kia của màn hình. Giờ thử tái hiện lại đúng y chang chuyển động đó xem.

Bạn có lẽ sẽ đến được cùng đích đến, nhưng bạn sẽ không tái hiện hoàn hảo được gia tốc, sự do dự và những điều chỉnh nhỏ của cử động đầu tiên. Vậy mà bạn cũng không cảm thấy mình đang giải một bài toán toán học đặc biệt phức tạp.

Đấy chính là thứ mình đã cố tái hiện với Balade.

![Balade, theme Ghost](assets/balade/balade_ghost_promo_1140x560.png)

Balade là một tiện ích trình duyệt khiến những con trỏ nhỏ tự động xuất hiện trên các trang web. Chúng đi dạo, kiểm tra các phần tử, đuổi theo nhau, va vào nhau và thậm chí có thể trông như đang chán.

Có ích gì không? Không hẳn. Nhưng đằng sau những mũi tên nhỏ này là một câu hỏi mà mình thấy hấp dẫn: ta đi xa đến đâu với toán học trước khi bắt đầu nhận ra một tính cách đằng sau vài pixel?

## Vấn đề của sự hoàn hảo

Để di chuyển một vật từ điểm A đến điểm B, cách giải hiển nhiên nhất là nội suy tọa độ của nó. Về mặt toán học thì sạch sẽ. Về mặt hình ảnh thì máy móc một cách khủng khiếp.

Ta có thể thêm gia tốc và giảm tốc. Nhưng vẫn còn thiếu một thứ: máy tính không bao giờ trượt mục tiêu, không do dự đổi ý, và chẳng có lý do gì để đi vòng.

Cùng với ChatGPT và Claude, mình đã khám phá nhiều hướng toán học khác nhau để tái hiện không chỉ chuyển động, mà cả những khiếm khuyết đi kèm với nó. Một phần nghiên cứu của mình cũng tập trung vào CursorSwarm, mà mình đã ghi lại các cơ chế của nó trước khi tự làm bản cài đặt của riêng mình mà không dùng lại code của nó.

Và khá nhanh, mình nhận ra một số câu trả lời đã tồn tại từ trước cả khi có trình duyệt web.

## Năm 1954, một người đã có sẵn một phần câu trả lời

Paul Fitts nghiên cứu mối quan hệ giữa tốc độ và độ chính xác của chuyển động của con người. Việc đến được mục tiêu mất nhiều thời gian hơn khi mục tiêu ở xa hoặc nhỏ.

Trong Balade, mình dùng một dạng logarit của định luật này:

**T = (0,08 + 0,085 × log₂(1 + D/W)) / v**

D là khoảng cách, W là chiều rộng của mục tiêu (tối thiểu 4 pixel), và v là tốc độ riêng của con trỏ. Thời lượng trước khi áp dụng tốc độ này bị giới hạn trong khoảng từ 0,12 đến 0,75 giây.

Với một mục tiêu rộng 24 pixel và tốc độ đơn vị, đi 100 pixel mất khoảng 0,28 giây, so với 0,51 giây cho 800 pixel. Xa hơn gấp tám lần, nhưng lâu hơn chưa đến gấp đôi.

Ta bắt đầu tái hiện một ràng buộc của hệ vận động người mà không cần tái hiện bộ não điều khiển nó.

## Hình dạng của một chuyển động

Biết một chuyển động kéo dài bao lâu không cho ta biết phải thực hiện nó như thế nào.

Năm 1985, Tamar Flash và Neville Hogan công bố một mô hình về sự phối hợp của cánh tay người dựa trên việc tối thiểu hóa jerk, đạo hàm của gia tốc. Với một dịch chuyển chuẩn hóa với điều kiện nghỉ ở hai đầu, ta thu được hàm này:

**s(t) = 10t³ - 15t⁴ + 6t⁵**

```javascript
function minimumJerk(t) {
    return t * t * t * (10 + t * (-15 + 6 * t));
}
```

Vài phép nhân là đủ để tạo ra một quá trình tiến triển tăng tốc rồi chậm lại một cách mượt mà.

Trong Balade, quỹ đạo được xây dựng từ các cung tròn được nối tiếp tuyến với nhau. Ta thu được các đường cong, chữ S, móc câu hoặc gợn sóng. Việc tham số hóa theo độ dài cung cho phép tách hình dạng của đường đi khỏi tiến triển theo thời gian.

Hình học quyết định đường đi. Fitts quyết định thời lượng. Minimum jerk quyết định tiến triển. Và mỗi con trỏ có thể biến dạng tiến triển này theo dấu ấn vận động riêng của nó.

![Bản demo hoạt hình của Balade](assets/balade/promo-ghost.gif)

Nhưng ngay cả với tất cả những thứ đó, các con trỏ của mình vẫn có thể trông giả tạo. Chúng quá giỏi.

## Dạy một cỗ máy cách mắc lỗi

Khi bạn cố với tới một nút nhỏ, bạn có lúc vượt qua nó trước khi quay lại. Thế nên mình đã đưa khiếm khuyết này vào: một con trỏ có thể trượt đích đến, dừng lại một chút rồi thực hiện một lần sửa chữa chính xác hơn.

Nếu mỗi con trỏ đều trượt mục tiêu đúng một lần, với đúng cùng một biên độ, ta chỉ đơn giản thay một sự hoàn hảo máy móc bằng một khiếm khuyết máy móc.

Cần đưa yếu tố bất định vào.

## Entropy, hay vì sao tính ngẫu nhiên là chưa đủ

Năm 1948, Claude Shannon đưa ra một thước đo độ bất định trong lý thuyết thông tin của ông:

**H(X) = -∑ pᵢ log₂(pᵢ)**

Hãy tưởng tượng bốn quỹ đạo khả thi. Nếu con trỏ luôn đi cùng một đường, entropy của lựa chọn đó bằng không. Nếu cả bốn đều đồng xác suất, nó bằng hai bit.

Việc tối đa hóa entropy này có khiến con trỏ của ta giống con người hơn không? Không. Một con trỏ mà vị trí hoàn toàn ngẫu nhiên ở mỗi khung hình sẽ trông như một lỗi đồ họa.

Thứ mình tìm kiếm nằm ở giữa hai cực này: một hành vi mà ta có thể hiểu được logic của nó mà không nhất thiết phải dự đoán được mọi chi tiết.

Đích đến vẫn dễ hiểu, nhưng cách đạt tới nó thì thay đổi. Các tham số cá nhân, các ràng buộc hình học và các trạng thái nội tại cấu trúc tính biến thiên này.

Mình không đo entropy thực sự của chuyển động con người ở đây, và mình cũng không chứng minh một sự hỗn loạn xác định theo nghĩa toán học. Entropy thông tin là khung để mình suy nghĩ về tính bất định của các hành vi này.

## Sự sống, sự kháng cự kỳ lạ này đối với sự hỗn loạn

Trong [Le Jeu de la Vie 2.0](https://youtu.be/cKkFzGMfWA8?t=470), EGO trình bày các xenobot, những cấu trúc sinh học được thiết kế từ các tế bào phôi của Xenopus laevis. Công trình của Kriegman, Blackiston, Levin và Bongard kết hợp thiết kế thuật toán với chế tạo sinh học.

Vào khoảng 8 phút 50, EGO có nhắc đến việc tiêm các RNA thông tin để định hướng sự biệt hóa tế bào. Nhưng đoạn khiến mình hứng thú nhất lại đến [vào khoảng 22 phút 20](https://youtu.be/cKkFzGMfWA8?t=1340), khi anh ấy nói về entropy.

Một tế bào duy trì tổ chức của nó, sửa chữa các cấu trúc của nó và tiêu hao năng lượng để bảo toàn chức năng của mình. Sự sống duy trì trật tự cục bộ bằng cách trao đổi vật chất và năng lượng với môi trường, mà không mâu thuẫn với định luật thứ hai của nhiệt động lực học.

Dĩ nhiên mình không hề so sánh các vật thể JavaScript của mình với các sinh vật sinh học.

Nhưng suy ngẫm này làm mình hứng thú vì một lý do khác: trong Balade, mình cố duy trì một sự nhất quán hành vi dù liên tục đưa yếu tố bất định vào.

Entropy nhiệt động lực học và entropy thông tin không hoán đổi cho nhau được. Tuy nhiên, chúng dẫn ta ở đây đến suy ngẫm về một câu hỏi chung: một tổ chức có thể tồn tại giữa những dao động bằng cách nào?

## Gắn một tính cách cho một biến số

![Các con trỏ của theme Classic](assets/balade/theme-classic.png)

Trong Balade, một số con trỏ nhanh hơn, số khác do dự hơn. Một số theo dõi đồng loại, trong khi số khác thích ở một mình.

Chúng có dấu ấn vận động, tính khí, vai trò xã hội, tâm trạng và thói quen. Về kỹ thuật, ta vẫn luôn nói về các tham số, các xác suất và những cỗ máy trạng thái nhỏ.

Một con trỏ nóng nảy không cảm thấy nóng nảy gì cả. Một con trỏ cô độc không cảm thấy cô độc gì cả.

Thế nhưng, nếu một con trỏ liên tục tràn đầy năng lượng hơn những con khác, ta bắt đầu nhận ra nó qua cách nó di chuyển. Một tính cách hoàn toàn ngẫu nhiên sẽ không phải là một tính cách, mà là một chuỗi hành vi không có tính liên tục.

Các tương tác tập thể cũng lấy cảm hứng từ công trình của Craig Reynolds về các hành vi tự trị. Các quy tắc cục bộ có thể tạo ra các cấu hình tập thể mà không cần một nhạc trưởng điều khiển từng chuyển động. Một lò xo cản còn cho phép mô phỏng một số cú va chạm nhất định.

## Mô phỏng sự nhàm chán

Làm sao để một con trỏ hiểu rằng nó đã kiểm tra đủ một phần tử rồi?

Balade dùng một khái niệm về sự bão hòa. Một phần tử càng được thăm nhiều, nó càng bớt thú vị. Sự bão hòa này giảm dần, trên thang mười phút. Một phần tử chưa từng được khám phá trở nên hấp dẫn hơn tương đối.

Con trỏ có thể trông như mất hứng thú với một nút, đi khám phá thứ khác rồi quay lại sau.

Nó không ý thức được mình đang chán. Mình không cần tái hiện chính sự nhàm chán, chỉ cần tái hiện một số biểu hiện quan sát được của nó.

Các chuỗi Markov bậc một còn cho phép học cục bộ các chuỗi cú nhấp và dự đoán một số đích đến nhất định. Các cú nhấp và gõ phím ma của các con trỏ vẫn là những mô phỏng hình ảnh: chúng không thay đổi các trường của trang.

![Balade, theme Field Notebook](assets/balade/theme-field-notebook.png)

## Vài hình tam giác và một hình tròn

Năm 1944, Fritz Heider và Marianne Simmel trình bày cho những người tham gia một hoạt hình gồm các hình dạng hình học đơn giản.

Không khuôn mặt, không đối thoại. Chỉ có chuyển động.

Vậy mà, những người tham gia tự phát kể những câu chuyện, gán ý định cho các hình dạng và diễn giải tương tác của chúng như các quan hệ xã hội.

Không có gì trong hình học của một hình tam giác có thể cảm thấy tức giận. Chính người quan sát xây dựng cách diễn giải này từ chuyển động.

Hơn 80 năm sau, mình thấy thí nghiệm này đặc biệt phù hợp khi nói về các nhân vật ảo hay thậm chí chỉ là những con trỏ chuột đơn giản.

## Vì sao ta lại gắn bó với những pixel?

Đó chính là tiêu đề của một video khác của EGO: [Pourquoi est-ce qu'on s'attache à des pixels ?](https://youtu.be/lQsNrwK9Esk).

Ta có thể gắn bó với một nhân vật hư cấu, một sinh vật ảo hoặc một vật thể mà ta đã đặt tên, ngay cả khi ta biết nó không có ý thức gì.

Việc biết bản chất nhân tạo của một thứ không ngăn ta gán cho nó những đặc tính con người. Đó chính là thứ người ta gọi là nhân hóa (anthropomorphism).

Trong Balade, một con trỏ thậm chí không có khuôn mặt. Nó không cần cười để trông vui vẻ, cũng không cần nói để trông nóng nảy.

Nó di chuyển. Và bộ não của ta làm phần còn lại.

Một phần tính cách mà ta nhận thấy không nằm trực tiếp trong mã nguồn. Nó nằm trong cách diễn giải mà ta dành cho quá trình thực thi của nó.

![Balade, theme Clay Pebbles](assets/balade/theme-clay-pebbles.png)

## Còn trí tuệ nhân tạo trong tất cả chuyện này thì sao?

Có một điều khá mỉa mai trong việc mình đã dùng hai trí tuệ nhân tạo để phát triển một hệ thống không dùng mạng nơ-ron nào.

ChatGPT và Claude đã đồng hành cùng mình trong việc khám phá các mô hình toán học, xây dựng các giả thuyết và thực nghiệm.

Nhưng một khi Balade chạy trong trình duyệt của bạn, không có LLM nào quyết định hành động tiếp theo của một con trỏ. Không suy luận từ xa, không mô hình sinh. Chỉ có toán học cổ điển, các trạng thái, tương tác và ngẫu nhiên.

Trí tuệ nhân tạo đã tham gia vào thiết kế hệ thống, chứ không tham gia vào quá trình vận hành của nó.

## Ngay cả hỗn loạn cũng phải hiệu quả

Dĩ nhiên tất cả những thứ này phải chạy trong một trình duyệt mà không biến mỗi trang web thành một bài đo hiệu năng CPU.

Trên một băng ghế 200 000 cử động, mỗi cử động 24 bước, nhiều phép thay thế đã được đánh giá:

| Tối ưu hóa | Kết quả trong bài đo |
| --- | --- |
| Xoay hướng lặp lại | Nhanh hơn khoảng 4 lần |
| Đường cong tiến triển tính trước | Loại bỏ các lũy thừa theo từng khung hình |
| Góc gấp ba không dùng atan2 | Nhanh hơn khoảng 3 lần |
| Khoảng cách bình phương | Nhanh hơn khoảng 2 lần |
| Bảng sin | Chậm hơn khoảng 3 lần, bị loại |

Một tối ưu hóa nghe hấp dẫn về mặt toán học không nhất thiết là một tối ưu hóa máy tính. Phải đo lường. Những kết quả này liên quan đến các phép toán đã kiểm tra, không phải một sự tăng tốc toàn cục của tiện ích.

## Bài báo khoa học

Mình muốn ghi lại thí nghiệm này bằng cách khác ngoài một README GitHub. Thế nên mình đã viết một bài báo có tựa đề **Balade : Comment de petites flèches ont appris à sembler vivantes**.

Bài báo chi tiết các mô hình toán học, các hằng số của chúng, các hành vi đã cài đặt, các thực nghiệm hiệu năng và các lỗi gặp phải trong quá trình phát triển. Đây là một công trình độc lập, chưa qua bình duyệt.

- [Đọc bài báo bằng tiếng Pháp (PDF)](https://github.com/fox3000foxy/balade-extension/releases/latest/download/balade.fr.pdf)
- [Đọc bài báo bằng tiếng Anh (PDF)](https://github.com/fox3000foxy/balade-extension/releases/latest/download/balade.en.pdf)
- [Mã nguồn LaTeX](https://github.com/fox3000foxy/balade-extension/tree/main/paper)
- [Trang của Balade và các bản demo](https://fox3000foxy.github.io/balade-extension/)
- [Giải thích tương tác về các mô hình](https://fox3000foxy.github.io/balade-extension/how-it-works.html)

## Cuối cùng, mình thực sự đã tái hiện được điều gì?

Mình không tái hiện một bộ não người. Mình không tạo ra ý thức. Mình cũng không chứng minh được quỹ đạo của mình không thể phân biệt được về mặt thống kê với quỹ đạo của một người dùng thực.

Mình chỉ đơn giản cố tái hiện đủ các đặc tính của chuyển động và hành vi con người để một vật thể ảo có thể trông như được sống bởi một thứ gì đó.

Code không cảm thấy gì. Các biến số không suy nghĩ. Các con trỏ không có ý thức về sự tồn tại của chính mình.

Nhưng nếu một trong số chúng biến mất sau khi đã đi dạo trên màn hình của bạn nhiều giờ, bạn có nhận ra sự vắng mặt của nó không?

Và nếu có, chính xác thì bạn sẽ nhớ điều gì?

Vài pixel?

Hay tính cách mà bạn đã trao cho chúng?

## Nguồn và tham khảo

- Fitts (1954), [The Information Capacity of the Human Motor System in Controlling the Amplitude of Movement](https://doi.org/10.1037/h0055392).
- Shannon (1948), [A Mathematical Theory of Communication](https://doi.org/10.1002/j.1538-7305.1948.tb01338.x).
- Flash và Hogan (1985), [The Coordination of Arm Movements: An Experimentally Confirmed Mathematical Model](https://doi.org/10.1523/JNEUROSCI.05-07-01688.1985).
- Heider et Simmel (1944), [An Experimental Study of Apparent Behavior](https://doi.org/10.2307/1416950).
- Reynolds (1987), [Flocks, Herds and Schools](https://doi.org/10.1145/37401.37406).
- Reynolds (1999), [Steering Behaviors For Autonomous Characters](https://www.red3d.com/cwr/steer/).
- Nass et Moon (2000), [Machines and Mindlessness](https://doi.org/10.1111/0022-4537.00153).
- Epley, Waytz et Cacioppo (2007), [On Seeing Human](https://doi.org/10.1037/0033-295X.114.4.864).
- Kriegman, Blackiston, Levin et Bongard (2020), [A scalable pipeline for designing reconfigurable organisms](https://doi.org/10.1073/pnas.1910837117).
- EGO, [Le Jeu de la Vie 2.0](https://youtu.be/cKkFzGMfWA8) et [Pourquoi est-ce qu'on s'attache à des pixels ?](https://youtu.be/lQsNrwK9Esk).
- Fox3000foxy, [Balade : Comment de petites flèches ont appris à sembler vivantes](https://github.com/fox3000foxy/balade-extension/releases/latest/download/balade.fr.pdf).
- [Ghi chú nghiên cứu về CursorSwarm](https://github.com/fox3000foxy/balade-extension/blob/main/docs/research.fr.md).
- [Mã nguồn của Balade](https://github.com/fox3000foxy/balade-extension).
