'use strict';
dichTrang();
/*
  Nút dấu hỏi: chữ giải thích dài nằm trong bảng nhỏ, bấm mới hiện. Thêm một chỗ thì ghi vào GIUP rồi đặt <button class="hoi" data-hoi="ten"> cạnh nó.
*/
const GIUP = {
  bay: [T('Tiếng bay quanh đầu'), T('Đeo tai nghe đúng bên trái, phải. Nút ở góc trên khung nhạc đổi qua lại giữa sân khấu có người hát và cái đầu đeo tai nghe.'), T('Kéo chấm tròn để tự đưa tiếng đi. Bấm Tự vẽ để vẽ đường bay của bạn.'), T('Mục Phần bay quanh đầu chọn được giọng hát hay nhạc nền bay riêng. Giọng được nhận ra vì nằm giữa bản thu, nên trống và đàn thu ở giữa cũng đi theo giọng.')],
  them: [T('Thêm nhạc'), T('Kéo file nhạc thả vào danh sách, hoặc bấm Thêm nhạc.'), T('Không có file thì bấm Nghe từ để mở YouTube, Spotify. Thấy bài thích thì bấm dấu cộng cạnh bài đó.'), T('Muốn đưa bài vào một danh sách riêng thì bấm nút ba chấm cạnh bài, chọn Thêm vào danh sách.'), T('File nằm trên máy bạn, không tải lên đâu cả.')],
  yt: [T('Tìm bài'), T('Gõ tên bài, hoặc dán link YouTube.'), T('Dán link một danh sách Spotify thì cả danh sách được đưa về đây.')],
  noi: [T('Nghe qua máy tính'), T('Máy tính của bạn mở bài rồi gửi tiếng sang điện thoại, nên máy tính phải bật và ứng dụng Quanh tai phải đang mở.'), T('Trên máy tính, mở Quanh tai, bấm Nghe từ, chọn Nghe trên điện thoại.'), T('Mở máy ảnh điện thoại quét mã vuông hiện ra rồi bấm Nối máy tính, hoặc nhập mã. Chỉ làm một lần.')],
  dt: [T('Nghe trên điện thoại'), T('YouTube, Spotify đủ bài, 8D, không quảng cáo, khóa máy vẫn nghe.'), T('Máy tính này mở bài rồi gửi tiếng sang, nên máy phải bật và ứng dụng phải đang mở.'), T('Mở máy ảnh trên điện thoại, quét mã vuông rồi bấm Nối máy tính. Hoặc mở trieutrem.github.io/quanh-tai, bấm Nghe từ, chọn YouTube rồi nhập mã. Chỉ làm một lần.')],
  tai: [T('Cỡ tai'), T('Tai mỗi người mỗi khác.'), T('Đeo tai nghe, bấm Nghe thử với từng cỡ. Cỡ nào nghe rõ tiếng ở ngoài đầu và phân biệt được trước với sau thì chọn.')],
  nhip: [T('Bay theo nhịp bài hát'), T('Mỗi vòng bay dài tròn mấy ô nhịp của bài, đầu ô nhịp thì tiếng ở ngay trước mặt.')],
  deu: [T('Các bài to đều nhau'), T('Bài thu nhỏ được nâng lên, bài thu to được hạ xuống, khỏi phải chỉnh âm lượng mỗi lần sang bài.')],
  roi: [T('Hoa, tuyết rơi'), T('Rơi khi dùng giao diện Tuyết hoặc Tết. Chế độ nhẹ ở mức cao nhất thì tự tắt.')],
  loi: [T('Tự tìm lời'), T('Bấm vào lời để mở cả bài. Trên máy tính, lời nằm ở khung bên phải. Trong ứng dụng Windows, video nào YouTube nghe ra chữ thì lời sáng đúng theo từng chữ đang hát.'), T('Bài mở từ YouTube, Spotify thì Quanh tai tìm lời giúp. Trong ứng dụng Windows, phụ đề của video được dùng trước.'), T('Lời lấy từ kho mở lrclib.net. Quanh tai gửi tên bài và ca sĩ sang đó để tìm, không gửi gì khác.'), T('Lời lệch với nhạc thì mở lời, bấm Khớp lại rồi bấm vào câu đang hát.')],
  sao: [T('Sao lưu và khôi phục'), T('File sao lưu có các tùy chỉnh, danh sách phát, bài yêu thích, lịch sử nghe và các bài YouTube đã thêm.'), T('File nhạc trong máy không nằm trong đó. Chuyển sang máy khác thì chép file nhạc sang rồi thêm lại.'), T('Khôi phục thì gộp thêm vào những gì đang có, còn tùy chỉnh thì thay bằng tùy chỉnh trong file.')],
  tiep: [T('Phát tiếp'), T('Hết danh sách thì ứng dụng tự phát tiếp các bài cùng kiểu với bài cuối, lấy theo gợi ý của YouTube. Bấm vào một bài để nghe ngay, bấm dấu cộng để cất vào danh sách.'), T('Muốn lặp lại danh sách hoặc dừng khi hết bài thì bấm nút Lặp lại ở thanh phát.')],
  san: [T('Mở sẵn bài kế'), T('Đang nghe bài này thì ứng dụng tải trước bài YouTube kế tiếp, nên chuyển bài gần như có tiếng ngay.'), T('Máy ít bộ nhớ hoặc mạng tính theo dung lượng thì nên tắt.')],
  nhe: [T('Chế độ nhẹ'), T('Hình vẽ thưa và gọn lại, bớt tiếng dội trong phòng. Tuyết và hoa rơi cũng ít đi.'), T('Để Tự động thì ứng dụng tự xem máy có theo kịp không.')],
  phim: [T('Phím tắt ở mọi nơi'), T('Đang ở chương trình khác vẫn bấm được.'), T('Ctrl+Alt+P: phát hoặc dừng'), T('Ctrl+Alt+mũi tên trái, phải: đổi bài'), T('Ctrl+Alt+mũi tên lên, xuống: chỉnh âm lượng'), T('Ctrl+Alt+M: thu thành cửa sổ nhỏ')],
  cung: [T('Mở cùng Windows'), T('Bật máy lên là Quanh tai chạy sẵn cạnh đồng hồ, không hiện cửa sổ.')],
  nen: [T('Tiếng nền'), T('Chạm vào chấm để bật hoặc tắt, kéo để đổi chỗ. Càng gần đầu nghe càng rõ.'), T('Bật chung với nhạc được. Mở nhạc ở thanh bên dưới.')],
  hat: [T('Tập hát'), T('Chạm vào sóng nhạc để tua.'), T('Kéo trên sóng nhạc để chọn đoạn cần tập, bài sẽ lặp lại đoạn đó.')],
  kara: [T('Hát karaoke'), T('Lời chạy to cả màn hình, giọng ca sĩ nhỏ lại. Bật Chấm điểm thì micro nghe bạn hát rồi cho điểm từng câu.'), T('Điểm là ước lượng theo giai điệu của bài, hát cao thấp hơn một quãng tám vẫn đúng. Đeo tai nghe thì chấm chuẩn hơn mở loa ngoài.'), T('Giọng ca sĩ được bớt theo chỗ nó nằm ở giữa bản thu, nên có bài vẫn còn nghe loáng thoáng. Bài thu một kênh thì không bớt được.'), T('Tiếng thu để chấm điểm chỉ dùng ngay tại máy, không lưu lại. Khi bạn bấm Hát cho cả phòng thì tiếng hát mới gửi sang máy của những người trong phòng.')],
  thu: [T('Thu giọng'), T('Đeo tai nghe rồi bấm. Bài phát từ đầu, micro thu giọng bạn. Đang chọn đoạn lặp thì chỉ thu đoạn đó.'), T('Điểm chỉ là ước lượng, tính theo giọng ca sĩ trong bài, hát cao thấp hơn một quãng tám vẫn đúng.'), T('Bản thu nằm trong máy này, đóng ứng dụng hoặc thu bài khác là mất. Muốn giữ thì lưu thành file.')],
  chung: [T('Nghe chung'), T('Tạo phòng rồi đưa mã cho bạn bè. Bạn mở bài nào, cả phòng cùng nghe đúng giây đó: nhạc trong máy, YouTube, Spotify hay SoundCloud.'), T('File nhạc đi từ máy bạn sang máy bạn bè và không được lưu lại ở đâu. Mạng không cho nối thẳng thì nhạc đi vòng qua một máy chuyển tiếp, có mã hóa nên máy đó không nghe được. Hai máy biết địa chỉ mạng của nhau.'), T('Bài YouTube, Spotify, SoundCloud thì mỗi máy tự mở lấy, phòng chỉ canh cho khớp giây.'), T('Tin nhắn, tiếng nói và tiếng hát cũng đi thẳng giữa các máy, đóng phòng là hết. Micro chỉ mở khi bạn bấm. Muốn bạn bè tự mở bài của họ thì bật trong phần Bài hát, hoặc cho phép từng người ở danh sách người.'), T('Hát cho cả phòng thì nên đeo tai nghe. Máy bạn chạy nhạc sớm hơn mọi người một chút, để tiếng hát tới nơi vẫn đúng nhịp.')],
  muoi: [T('Bịt mắt bắt muỗi'), T('Con muỗi vo ve quanh đầu bạn, càng lúc càng sát. Nghe nó ở hướng nào thì chạm vào hướng đó trên hình để đập.'), T('Để nó áp vào tai là bị đốt. Bị đốt ba lần thì thua. Càng bắt được nhiều, con sau bay càng nhanh.'), T('Dùng bàn phím: mũi tên trái phải để xoay vợt, phím cách để đập.')],
  xuat: [T('Chọn loại file'), T('M4A nhẹ, mở được ở điện thoại và hầu hết máy nghe nhạc.'), T('WAV nặng nhưng giữ nguyên chất lượng.')],
  sp: [T('Spotify trên điện thoại'), T('Spotify chỉ cho trang khác phát thử khoảng 30 giây mỗi bài.'), T('Muốn nghe hết bài thì nối với máy tính, hoặc mở ứng dụng Spotify.')],
  spnoi: [T('Spotify qua máy tính'), T('Gõ tên bài, dán link, hoặc chọn một danh sách.'), T('Máy tính mở bản YouTube của đúng bài đó rồi gửi sang, nên nghe đủ bài, 8D và khóa máy vẫn nghe.')],
  sc: ['SoundCloud', T('Mở SoundCloud tìm bài, bấm Chia sẻ, sao chép liên kết rồi quay lại đây bấm Dán link.')],
};
{
  const h = document.getElementById('hopGiup'), noi = h.querySelector('.giup-chu');
  for (const n of document.querySelectorAll('.hoi')) { n.type = 'button'; n.textContent = '?'; if (GIUP[n.dataset.hoi]) { n.title = T('Giải thích'); n.setAttribute('aria-label', T`Giải thích: ${GIUP[n.dataset.hoi][0]}`); } n.setAttribute('aria-haspopup', 'dialog'); }
  document.addEventListener('click', e => {
    const n = e.target.closest?.('.hoi'), m = n && GIUP[n.dataset.hoi]; if (!m) return; e.preventDefault(); e.stopPropagation();
    document.getElementById('giupTua').textContent = m[0]; noi.replaceChildren(...m.slice(1).map(c => { const p = document.createElement('p'); p.textContent = c; return p; })); h.showModal();
  }, true);
  h.addEventListener('click', e => { if (e.target === h) h.close(); });
}
