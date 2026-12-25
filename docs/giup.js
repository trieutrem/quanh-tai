'use strict';
/*
  Nút dấu hỏi: chữ giải thích dài nằm trong bảng nhỏ, bấm mới hiện. Thêm một chỗ thì ghi vào GIUP rồi đặt <button class="hoi" data-hoi="ten"> cạnh nó.
*/
const GIUP = {
  bay: ['Tiếng bay quanh đầu', 'Đeo tai nghe đúng bên trái, phải.', 'Kéo chấm tròn để tự đưa tiếng đi. Bấm Tự vẽ để vẽ đường bay của bạn.', 'Mục Phần bay quanh đầu chọn được giọng hát hay nhạc nền bay riêng. Giọng được nhận ra vì nằm giữa bản thu, nên trống và đàn thu ở giữa cũng đi theo giọng.'],
  them: ['Thêm nhạc', 'Kéo file nhạc thả vào danh sách, hoặc bấm Thêm nhạc.', 'Không có file thì bấm Nghe từ để mở YouTube, Spotify. Thấy bài thích thì bấm dấu cộng cạnh bài đó.', 'Muốn đưa bài vào một danh sách riêng thì bấm nút ba chấm cạnh bài, chọn Thêm vào danh sách.', 'File nằm trên máy bạn, không tải lên đâu cả.'],
  yt: ['Tìm bài', 'Gõ tên bài, hoặc dán link YouTube.', 'Dán link một danh sách Spotify thì cả danh sách được đưa về đây.'],
  noi: ['Nghe qua máy tính', 'Máy tính của bạn mở bài rồi gửi tiếng sang điện thoại, nên máy tính phải bật và ứng dụng Quanh tai phải đang mở.', 'Trên máy tính, mở Quanh tai, bấm Nghe từ, chọn Nghe trên điện thoại.', 'Mở máy ảnh điện thoại quét mã vuông hiện ra rồi bấm Nối máy tính, hoặc nhập mã. Chỉ làm một lần.'],
  dt: ['Nghe trên điện thoại', 'YouTube, Spotify đủ bài, 8D, không quảng cáo, khóa máy vẫn nghe.', 'Máy tính này mở bài rồi gửi tiếng sang, nên máy phải bật và ứng dụng phải đang mở.', 'Mở máy ảnh trên điện thoại, quét mã vuông rồi bấm Nối máy tính. Hoặc mở trieutrem.github.io/quanh-tai, bấm Nghe từ, chọn YouTube rồi nhập mã. Chỉ làm một lần.'],
  tai: ['Cỡ tai', 'Tai mỗi người mỗi khác.', 'Đeo tai nghe, bấm Nghe thử với từng cỡ. Cỡ nào nghe rõ tiếng ở ngoài đầu và phân biệt được trước với sau thì chọn.'],
  nhip: ['Bay theo nhịp bài hát', 'Mỗi vòng bay dài tròn mấy ô nhịp của bài, đầu ô nhịp thì tiếng ở ngay trước mặt.'],
  deu: ['Các bài to đều nhau', 'Bài thu nhỏ được nâng lên, bài thu to được hạ xuống, khỏi phải chỉnh âm lượng mỗi lần sang bài.'],
  nhe: ['Chế độ nhẹ', 'Hình vẽ thưa và gọn lại, bớt tiếng dội trong phòng. Tuyết và hoa rơi cũng ít đi.', 'Để Tự động thì ứng dụng tự xem máy có theo kịp không.'],
  phim: ['Phím tắt ở mọi nơi', 'Đang ở chương trình khác vẫn bấm được.', 'Ctrl+Alt+P: phát hoặc dừng', 'Ctrl+Alt+mũi tên trái, phải: đổi bài', 'Ctrl+Alt+mũi tên lên, xuống: chỉnh âm lượng', 'Ctrl+Alt+M: thu thành cửa sổ nhỏ'],
  cung: ['Mở cùng Windows', 'Bật máy lên là Quanh tai chạy sẵn cạnh đồng hồ, không hiện cửa sổ.'],
  nen: ['Tiếng nền', 'Chạm vào chấm để bật hoặc tắt, kéo để đổi chỗ. Càng gần đầu nghe càng rõ.', 'Bật chung với nhạc được. Mở nhạc ở thanh bên dưới.'],
  hat: ['Tập hát', 'Chạm vào sóng nhạc để tua.', 'Kéo trên sóng nhạc để chọn đoạn cần tập, bài sẽ lặp lại đoạn đó.'],
  thu: ['Thu giọng', 'Đeo tai nghe rồi bấm. Bài phát từ đầu, micro thu giọng bạn. Đang chọn đoạn lặp thì chỉ thu đoạn đó.', 'Điểm chỉ là ước lượng, tính theo giọng ca sĩ trong bài, hát cao thấp hơn một quãng tám vẫn đúng.', 'Bản thu nằm trong máy này, đóng ứng dụng hoặc thu bài khác là mất. Muốn giữ thì lưu thành file.'],
  chung: ['Nghe chung', 'Tạo phòng rồi đưa mã cho bạn bè. Bạn mở bài nào, cả phòng cùng nghe đúng giây đó: nhạc trong máy, YouTube, Spotify hay SoundCloud.', 'File nhạc đi từ máy bạn sang máy bạn bè và không được lưu lại ở đâu. Mạng không cho nối thẳng thì nhạc đi vòng qua một máy chuyển tiếp, có mã hóa nên máy đó không nghe được. Hai máy biết địa chỉ mạng của nhau.', 'Bài YouTube, Spotify, SoundCloud thì mỗi máy tự mở lấy, phòng chỉ canh cho khớp giây.'],
  muoi: ['Bịt mắt bắt muỗi', 'Con muỗi vo ve quanh đầu bạn, càng lúc càng sát. Nghe nó ở hướng nào thì chạm vào hướng đó trên hình để đập.', 'Để nó áp vào tai là bị đốt. Bị đốt ba lần thì thua. Càng bắt được nhiều, con sau bay càng nhanh.', 'Dùng bàn phím: mũi tên trái phải để xoay vợt, phím cách để đập.'],
  xuat: ['Chọn loại file', 'M4A nhẹ, mở được ở điện thoại và hầu hết máy nghe nhạc.', 'WAV nặng nhưng giữ nguyên chất lượng.'],
  sp: ['Spotify trên điện thoại', 'Spotify chỉ cho trang khác phát thử khoảng 30 giây mỗi bài.', 'Muốn nghe hết bài thì nối với máy tính, hoặc mở ứng dụng Spotify.'],
  spnoi: ['Spotify qua máy tính', 'Gõ tên bài, dán link, hoặc chọn một danh sách.', 'Máy tính mở bản YouTube của đúng bài đó rồi gửi sang, nên nghe đủ bài, 8D và khóa máy vẫn nghe.'],
  sc: ['SoundCloud', 'Mở SoundCloud tìm bài, bấm Chia sẻ, sao chép liên kết rồi quay lại đây bấm Dán link.'],
};
{
  const h = document.getElementById('hopGiup'), noi = h.querySelector('.giup-chu');
  for (const n of document.querySelectorAll('.hoi')) { n.type = 'button'; n.textContent = '?'; if (GIUP[n.dataset.hoi]) { n.title = 'Giải thích'; n.setAttribute('aria-label', `Giải thích: ${GIUP[n.dataset.hoi][0]}`); } n.setAttribute('aria-haspopup', 'dialog'); }
  document.addEventListener('click', e => {
    const n = e.target.closest?.('.hoi'), m = n && GIUP[n.dataset.hoi]; if (!m) return; e.preventDefault(); e.stopPropagation();
    document.getElementById('giupTua').textContent = m[0]; noi.replaceChildren(...m.slice(1).map(c => { const p = document.createElement('p'); p.textContent = c; return p; })); h.showModal();
  }, true);
  h.addEventListener('click', e => { if (e.target === h) h.close(); });
}
