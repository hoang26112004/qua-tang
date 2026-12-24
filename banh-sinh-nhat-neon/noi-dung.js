/* ======================================================================
   ✏️  SỬA CHỮ Ở ĐÂY  ✏️
   - Chỉ sửa phần chữ nằm GIỮA HAI DẤU NGOẶC KÉP  "  "
   - Không xoá dấu ngoặc kép, dấu phẩy ở cuối dòng, hay các dấu [ ] { }
   - Không gõ thêm dấu ngoặc kép " bên trong câu chữ
   - Sửa xong: bấm Ctrl + S để lưu, rồi mở lại index.html bằng trình duyệt
   - Người nhận cũng tự đổi được chữ ngay trên trang (nút "Sửa chữ" hình bút chì);
     chữ đó chỉ lưu trong trình duyệt của họ, không làm đổi file này.
   ====================================================================== */
window.NOI_DUNG = {

  // Tên hiện trên tab trình duyệt
  tenTab: "Chúc Mừng Sinh Nhật",

  // Màn hình mở đầu: câu chữ và chữ trên nút bấm
  loiMoDau: "Hôm nay là một ngày thật đặc biệt…",
  nutBatDau: "Mở quà 🎁",

  // Tuổi: hiện thành cây nến hình con số trên bánh (tối đa 3 chữ số).
  // Để trống "" thì bánh cắm 5 cây nến thường (khi không muốn ghi tuổi).
  tuoi: "24",

  // Dòng chữ lớn đầu tiên trên tấm thiệp
  chuLon: "Happy Birthday",

  // Người nhận
  guiToi: "GỬI: Bông Hoa đẹp nhất của tôi 💖",

  // Tiêu đề lời chúc
  tieuDe: "Chúc Mừng Sinh Nhật!",

  // Lời chúc: mỗi dòng là một câu. Muốn thêm dòng thì chép thêm một dòng giống vậy.
  loiChuc: [
    "Chúc Hoa tuổi mới thật nhiều niềm vui và sức khoẻ,",
    "mọi điều ước đều thành sự thật, mỗi ngày đều rực rỡ,",
    "và luôn bên cạnh Hoàng.",
  ],

  // Câu chúc hiện ra mỗi lần thổi tắt nến (chọn ngẫu nhiên)
  chucKhiThoiNen: [
    "Điều ước của bạn đã bay tới các vì sao ✨",
    "Chúc tuổi mới rực rỡ như ánh nến 🕯️",
    "Mong mọi điều tốt đẹp nhất sẽ đến với bạn 💖",
    "Tuổi mới thêm yêu đời, thêm may mắn 🎉",
    "Cảm ơn vì bạn đã đến với thế giới này 🎂",
  ],

  // Màu của bánh và thiệp: "hong" (hồng tím), "xanh" (xanh băng) hoặc "vang" (vàng cam)
  mau: "hong",

  // Nhạc nền (tuỳ chọn): để trống "" thì trang tự chơi giai điệu Happy Birthday kiểu hộp nhạc.
  // Muốn dùng bài của bạn: chép file .mp3 vào cùng thư mục với index.html rồi ghi đúng tên file
  // vào đây, ví dụ   nhac: "bai-hat-cua-toi.mp3",
  nhac: "",

  // Ảnh kỷ niệm: hiện thành cuộn thước phim SAU KHI thổi tắt nến.
  // Chép ảnh vào thư mục image, rồi ghi đường dẫn như các dòng dưới.
  // Muốn thêm ảnh: chép thêm một dòng giống vậy, kể cả dấu phẩy cuối.
  // Để trống  anh: []  thì không hiện cuộn phim.
  anh: [
    "image/hua.jpg",
    "image/gongzhu.jpg",
    "image/nupengyou.jpg",
    "image/hoa.jpg",
    "image/pth.jpg",
    "image/fanshihua.jpg",
  ],

  // Lá thư: hiện thành phong thư nhỏ SAU KHI cuộn phim chạy vài giây.
  // Mỗi dòng là một câu. Muốn thêm dòng thì chép thêm một dòng giống vậy.
  // Để trống  thu: []  thì không hiện phong thư.
  thu: [
    "Hoa à,",
    "mình không đến để viết tiếp quá khứ.",
    "Mình ở đây, để cùng Hoa đi qua hiện tại",
    "và cả những ngày phía trước.",
    "— Hoàng",
  ],

  // Nút "Sửa chữ" cho người nhận tự đổi chữ trên trang: true = hiện, false = ẩn
  choPhepSua: true,

};
