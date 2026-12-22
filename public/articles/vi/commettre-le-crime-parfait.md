---
title: "Gây ra tội ác hoàn hảo (làm ơn hãy ký các commit của bạn)"
description: "Một vụ phá hoại GitHub, danh tính bị giả mạo và mười năm sự nghiệp bị đe dọa: vì sao cần ký commit."
date: 2026-12-22
tags: ["git", "github", "security", "cryptography", "devops"]
authors:
  - fox3000foxy
author_pubkey: "MFkwEwYHKoZIzj0CAQYIKoZIzj0DAQcDQgAEoFS9I15CAZojXYc6NMqggEYGct9o9b3JnWdXWOtlzgs2lclmqw8adtWgXUeeBMRHvm5LoajQ+OcImaAyA8jwYA=="
author_sig: "W8nWwurih/v0FWo060nVFdT3J2rGUPkTio0WQ8YBz7fg/imGRS3+plJSY72DJh6WnqeminxmHtAxWjIu2ncTgg=="
---

Hãy tưởng tượng bạn đã làm việc tại cùng một công ty suốt mười năm. Toàn bộ mã nguồn nằm trên GitHub: repository riêng tư, quyền truy cập được phân chia cẩn thận, CI, kiểm thử và workflow triển khai. Nghe có vẻ an toàn đấy chứ? Nhánh chính tên `main` hay `master` thì kệ đi, chẳng phải vấn đề ở đây.

Thứ Sáu, 5 giờ chiều. Bạn tắt IDE, về nhà, chuẩn bị tận hưởng cuối tuần.

Đến 9 giờ 43 tối, điện thoại reo. Sếp gọi.

“Production sập rồi! Khách hàng chẳng truy cập được gì hết! Cậu đã làm cái quái gì vậy?”

Bạn mở GitHub. Repository chính **trống trơn**. Không còn mã nguồn, không còn kiểm thử, không còn tài liệu. Chỉ sót lại workflow triển khai lên production.

Bạn mở commit cuối cùng. **Ảnh đại diện của bạn. Tên của bạn. Email của bạn.**

Cái gì cơ?! Bạn đang ở nhà. Máy làm việc đã tắt. Bạn chẳng push gì cả. Tải lại trang. Vẫn là tên bạn.

Mười năm xây dựng hạ tầng, giờ bạn lại thành nghi phạm số một trong vụ phá hủy chính hạ tầng ấy.

## Một workflow đáng ngờ

Trong lịch sử GitHub Actions, bạn thấy một workflow chạy theo lịch ngay trước khi hệ thống báo động. File YAML đã bị xóa khỏi repository, nhưng lịch sử lần chạy và log có thể vẫn còn nếu chưa hết thời hạn lưu trữ.

Log cho thấy các thao tác Git mang tính phá hoại: tạo lịch sử mới, thay thế nhánh chính, chỉ giữ file workflow triển khai. Rồi hai dòng xuất hiện: `git config user.name` và `git config user.email` với **thông tin của bạn**. Còn có lệnh tải script từ một máy chủ bên ngoài.

Bạn hiểu chuyện đã xảy ra bằng cách nào, nhưng không biết ai thiết lập nó. Một số sự kiện audit không còn nữa. Lịch sử Git bị viết lại. Sếp cần tên thủ phạm. Bạn không có.

## Bốn năm trước

Hãy gọi người đồng nghiệp cũ là **Phi-líp**. Anh ta khá thân thiện, thỉnh thoảng đi làm muộn, thỉnh thoảng ngồi uống cà phê quá lâu. Thời đại dịch, công ty phải cắt giảm chi phí. Trong câu chuyện hư cấu này, ban quản lý lấy những lỗi nhỏ ấy làm cớ để giảm chi phí sa thải.

Phi-líp nhận thông báo nghỉ việc trước một tháng nhưng vẫn giữ quyền truy cập các hệ thống nhạy cảm. Anh ta giận dữ, lo lắng vì mất thu nhập giữa khủng hoảng y tế và cảm thấy bị phản bội.

Anh ta không đăng lời đe dọa trên Slack. Thay vào đó, anh âm thầm để lại một cơ chế phá hoại đang ngủ trong hệ thống tự động hóa. Sau đó rời công ty.

Bốn năm trôi qua. Nhân viên thay đổi, dependency được cập nhật, chẳng ai kiểm tra kỹ workflow cũ. Cho đến một tối thứ Sáu, cơ chế ấy kích hoạt. Tên trên commit không phải của Phi-líp.

**Mà là của bạn.**

Câu chuyện là hư cấu. Lỗ hổng về cách Git ghi nhận danh tính thì có thật.

## Git không biết bạn thực sự là ai

Commit Git có các trường `author` và `committer`. Đây là **thông tin tự khai**, không phải danh tính đã được xác minh. Người tạo commit có thể điền tên và địa chỉ email tùy ý. GitHub có thể liên kết email đó với tài khoản rồi hiển thị avatar, nhưng điều đó không chứng minh ai viết mã hoặc xác thực lần push.

Push có thể được xác thực bằng tài khoản, PAT, GitHub App, deploy key hoặc `GITHUB_TOKEN` của workflow. Nhật ký audit có thể cho biết thông tin đăng nhập nào được dùng, nhưng không phải lúc nào cũng xác định được người thật đứng phía sau.

Xác thực hai yếu tố bảo vệ tài khoản GitHub của bạn. Nó không xác minh hai trường `author` và `committer`.

## Bằng chứng biến mất, nghi ngờ vẫn còn

Công ty liên hệ GitHub. Một số log có thể còn, một số đã hết thời hạn lưu. Việc xóa tài khoản hoặc yêu cầu xóa dữ liệu theo GDPR **không mặc nhiên xóa mọi bằng chứng**: có ngoại lệ phục vụ tranh chấp pháp lý. Tuy nhiên, sau bốn năm, không gì bảo đảm có thể truy ra trách nhiệm một cách chắc chắn.

Quyền truy cập của bạn bị thu hồi. Đồng nghiệp bắt đầu tránh mặt. Luật sư vào cuộc. Bạn phải giải thích với những người chưa từng dùng Git rằng ảnh đại diện không phải bằng chứng pháp y.

**Một bản án hình sự không nên chỉ dựa vào cách gán tác giả như vậy.** Suy đoán vô tội và bằng chứng thực tế vẫn là nền tảng. Nhưng danh tiếng, tiền bạc và mười năm niềm tin có thể tổn hại ngay cả trước khi điều tra kết thúc.

## Điều có thể giúp: ký commit

Git hỗ trợ chữ ký GPG, SSH và X.509 (S/MIME). Chữ ký mật mã gắn nội dung cùng metadata của commit với một khóa riêng. GitHub có thể kiểm tra và hiển thị `Verified` nếu đáp ứng điều kiện của nền tảng.

Ai cũng có thể sao chép tên và email bạn. Nhưng nếu không có khóa riêng của bạn, họ không thể tạo **chữ ký hợp lệ của bạn**.

Tạo khóa SSH chuyên để ký:

```bash
ssh-keygen -t ed25519 -f ~/.ssh/git_signing
```

Thêm `~/.ssh/git_signing.pub` vào GitHub tại **SSH and GPG keys**, chọn **Signing Key**, rồi cấu hình:

```bash
git config --global gpg.format ssh
git config --global user.signingkey ~/.ssh/git_signing.pub
git config --global commit.gpgsign true
git config --global tag.gpgSign true
```

Bạn cũng có thể dùng GPG, tải khóa công khai lên GitHub và cấu hình Git:

```bash
gpg --full-generate-key
gpg --list-secret-keys --keyid-format=long
git config --global gpg.format openpgp
git config --global user.signingkey YOUR_KEY_ID
git config --global commit.gpgsign true
```

Giữ an toàn khóa riêng và thu hồi khi bị lộ.

## Chặn commit chưa ký ngay trước khi push

Git hook `pre-push` có thể kiểm tra các commit chuẩn bị gửi và từ chối những commit thiếu chữ ký đáng tin cậy:

```bash
git verify-commit COMMIT_HASH
```

Để kiểm tra chữ ký SSH trên máy, thiết lập danh sách người ký được phép:

```bash
git config --global gpg.ssh.allowedSignersFile ~/.config/git/allowed_signers
```

Nhưng hook cục bộ có thể bị bỏ qua. Chính sách bắt buộc phải được áp dụng **trên máy chủ**. Trong GitHub, bật **Require signed commits** ở branch protection hoặc rulesets. Yêu cầu pull request, duyệt qua `CODEOWNERS`, cấm force push, giới hạn quyền của `GITHUB_TOKEN`, xuất log audit và kiểm tra backup. Đừng quên rà soát ngoại lệ dành cho admin và ứng dụng.

## Verified không đồng nghĩa vô tội

Chữ ký chứng minh một khóa đã ký một đối tượng, không chứng minh ai ngồi trước bàn phím hoặc mã đó an toàn. Khóa có thể bị đánh cắp, tự động hóa có thể bị xâm nhập.

Chữ ký sẽ khiến việc mạo danh trong câu chuyện khó hơn. **Nhưng chỉ chữ ký thôi không ngăn được phá hoại.** Vẫn cần giới hạn quyền và kiểm toán workflow.

## Bài học

Doanh nghiệp: đừng nhầm danh tính hiển thị với danh tính đã được chứng minh. Bảo vệ branch, workflow, log và bản sao lưu.

Lập trình viên: ký các thay đổi của mình và giữ an toàn khóa. Đừng để avatar GitHub trở thành lời buộc tội.

Git hash bảo đảm tính toàn vẹn của đối tượng, **không bảo đảm danh tính người tạo ra nó**.

Tên không phải bằng chứng. Email không phải bằng chứng. Avatar không phải bằng chứng.

**Vậy nên, làm ơn hãy ký các commit của bạn.**
