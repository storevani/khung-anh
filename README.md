# 🖼️ Digital Photo Frame

Ứng dụng web trình chiếu ảnh album local, chạy được bằng Docker.

## Mục tiêu

- Mở trang web `/play/[deviceSlug]` trên Android box hoặc máy tính bảng Windows 10 để trình chiếu ảnh fullscreen.
- Giao diện quản trị từ xa qua web để upload ảnh, tạo album, gán album cho thiết bị.

## Stack

- Next.js App Router
- TypeScript
- Tailwind CSS
- Prisma ORM + SQLite
- Docker

## Cấu trúc thư mục

```
/app/data/app.db          # Database SQLite
/app/data/photos/                       # Ảnh upload
/app/data/photos/{albumId}/original/    # Ảnh gốc đã chuẩn hóa EXIF
/app/data/photos/{albumId}/thumbs/      # Thumbnail WebP tối đa 400px
```

Ảnh đã upload từ phiên bản cũ trong `/app/data/photos/{albumId}/` vẫn tiếp tục
được hỗ trợ.

## Hướng dẫn chạy

### 1. Cấu hình .env

```bash
cp .env.example .env
```

Chỉnh sửa `.env`:

```env
ADMIN_USER=admin
ADMIN_PASSWORD=your-secure-password
DATABASE_URL="file:/app/data/app.db"
MAX_UPLOAD_MB=20
TZ=Asia/Ho_Chi_Minh
```

### 2. Chạy Docker

```bash
docker compose up -d --build
```

Hoặc chạy dev (không cần Docker):

```bash
cp .env.example .env
npm install
npx prisma generate
npx prisma db push
npm run dev
```

### 3. Truy cập Admin

Mở trình duyệt: `http://localhost:3000/admin/login`

Đăng nhập bằng tài khoản đã cấu hình trong `.env`.

### 4. Tạo Album

- Vào mục **📁 Albums**
- Nhấn **+ Tạo album**, đặt tên
- Chọn album vừa tạo
- Nhấn **📤 Upload ảnh** để upload ảnh (jpg, jpeg, png, webp)

### 5. Upload Ảnh

- Trong trang chi tiết album, nhấn nút **📤 Upload ảnh**
- Chọn nhiều ảnh cùng lúc
- Chỉ chấp nhận file jpg, jpeg, png, webp
- Giới hạn dung lượng theo MAX_UPLOAD_MB

### 6. Tạo Thiết bị

- Vào mục **📱 Thiết bị**
- Nhấn **+ Thêm thiết bị**
- Điền thông tin:
  - Tên thiết bị
  - Chọn album
  - Thời gian chuyển ảnh (5/10/15/30/60 giây)
  - Chế độ: Sequential (liên tục) hoặc Random (ngẫu nhiên)
  - Cách hiển thị ảnh: contain, cover hoặc blur-background
  - Bật/tắt đồng hồ và lịch
  - Vị trí widget

### 7. Mở link Player trên thiết bị

- Trong Dashboard hoặc Devices, nhấn nút 📋 để copy URL player
- URL dạng: `http://<server-ip>:3000/play/<deviceSlug>`
- Mở URL trên Android box hoặc Windows tablet
- Trang sẽ tự động trình chiếu ảnh fullscreen

## Tính năng

### Admin

- Dashboard hiển thị trạng thái online/offline thiết bị
- Dashboard tự refresh mỗi 15 giây, hiển thị Online trong 45 giây gần nhất,
  Offline hoặc Never seen
- Quản lý album CRUD, upload ảnh, xóa ảnh
- Quản lý thiết bị, cấu hình trình chiếu

### Player

- Trình chiếu fullscreen, nền đen
- Hiệu ứng fade mượt khi chuyển ảnh
- Tự động reload cấu hình mỗi 30 giây
- Gửi heartbeat mỗi 15 giây
- Hiển thị đồng hồ HH:mm, thứ, ngày/tháng/năm tiếng Việt
- Lịch mini tùy chọn
- Widget vị trí tùy chỉnh (4 góc)
- Nút bật/tắt toàn màn hình; con trỏ và nút tự ẩn sau 3 giây không thao tác

### Giữ màn hình luôn sáng trên Android/Windows

Trang `/play/[deviceSlug]` dùng Screen Wake Lock API của trình duyệt. Khi hoạt động thành công,
player sẽ hiện nhãn `Man hinh luon sang` ở góc trái dưới; nhãn này tự ẩn cùng con trỏ sau
3 giây không thao tác. Wake Lock sẽ tự xin lại khi tab/app quay về foreground.

Lưu ý vận hành:

- Mở player bằng Chrome/Edge hiện đại. Wake Lock thường cần HTTPS hoặc `localhost`.
- Trên Android box, tắt chế độ tiết kiệm pin cho trình duyệt/kiosk app và đặt Sleep/Screen timeout thành `Never` nếu firmware cho phép.
- Trên Windows tablet, vào Settings > System > Power & battery > Screen and sleep, đặt `When plugged in` thành `Never`.
- Nếu trình duyệt báo `Trinh duyet chua ho tro giu sang` hoặc `Khong bat duoc giu sang`, cấu hình OS/kiosk là lớp dự phòng bắt buộc.

## Phase 2 - Cụm 1

- Ảnh upload mới được tự động xoay đúng chiều theo EXIF bằng Sharp.
- Ảnh gốc đã chuẩn hóa và thumbnail WebP được lưu riêng.
- Admin ưu tiên tải thumbnail; ảnh cũ chưa có thumbnail tự fallback về ảnh gốc.
- Player hỗ trợ `contain`, `cover` và `blur-background`.

Sau khi cập nhật schema, chạy:

```bash
npx prisma generate
npx prisma db push
```

Để tạo thumbnail còn thiếu cho ảnh cũ sau khi cập nhật database:

```bash
npm run photos:generate-thumbnails
```

## Phase 2 - Cụm 2

### Dashboard online/offline

- Player gửi heartbeat mỗi 15 giây.
- Dashboard tự refresh mỗi 15 giây.
- Thiết bị được tính Online nếu heartbeat gần nhất trong 45 giây, Offline nếu
  quá 45 giây và Never seen nếu chưa từng kết nối.
- Dashboard có nút copy URL player và Preview.

### Lịch chiếu theo giờ

1. Vào mục **Thiết bị**, nhấn sửa thiết bị.
2. Bật **Lịch chiếu theo giờ** rồi lưu thiết bị.
3. Trong section **Lịch chiếu**, thêm một hoặc nhiều khung giờ.
4. Chọn ngày trong tuần, giờ bắt đầu, giờ kết thúc và action:
   - **Chiếu album**: bắt buộc chọn album.
   - **Màn hình nghỉ**: player chuyển sang nền đen, vẫn giữ đồng hồ nếu đã bật.

Khung giờ qua ngày như `22:00 - 07:00` được hỗ trợ. Các khung giờ đang bật
không được overlap trên cùng một ngày. Khi không có lịch nào match, player dùng
album mặc định của thiết bị. Múi giờ lấy từ biến `TZ`, mặc định
`Asia/Ho_Chi_Minh`.

## Phase 2 - Cụm 3

### Pairing thiết bị

Flow tạo thiết bị thủ công trong mục **Thiết bị** vẫn hoạt động như cũ. Để ghép
nhanh Android box hoặc Windows tablet:

1. Mở `http://<server-ip>:3000/pair` trên thiết bị cần ghép.
2. Thiết bị hiển thị mã pairing 6 ký tự, có hiệu lực trong 10 phút.
3. Trên máy quản trị, vào **Pairing**, nhập mã và cấu hình thiết bị.
4. Nhấn **Ghép thiết bị**.
5. Thiết bị tự chuyển sang `/play/<deviceSlug>` và xuất hiện trên Dashboard.

Mã pairing đã hết hạn hoặc đã dùng không thể sử dụng lại. Trang `/pair` kiểm
tra trạng thái mỗi 3 giây và cho phép tạo mã mới khi mã cũ hết hạn.

## Phase 2 - Cụm 4

### Import ảnh từ URL

Trong chi tiết album, nhấn **Import từ URL**, nhập mỗi URL trên một dòng rồi
nhấn **Bắt đầu import**. Mỗi lần import tối đa 20 URL. Kết quả hiển thị số ảnh
thành công và lý do lỗi cho từng URL thất bại.

Backend chỉ chấp nhận `http` hoặc `https`, giới hạn dung lượng theo
`MAX_UPLOAD_MB`, timeout sau 10 giây và chỉ nhận JPEG, PNG hoặc WebP. URL được
resolve DNS và chặn địa chỉ localhost, loopback, private, link-local ở từng
redirect trước khi tải. Ảnh hợp lệ tiếp tục đi qua pipeline Sharp: xoay EXIF,
lưu original và tạo thumbnail WebP.

### Backup và restore

Ứng dụng Docker lưu dữ liệu thật tại thư mục host `./data`. Tạo backup bằng:

```bash
npm run backup
```

File `.tar.gz` được lưu trong `./backups` với timestamp. Restore thủ công:

```bash
docker compose down
tar -xzf backups/digital-photo-frame-backup-YYYYMMDD-HHMMSS.tar.gz
docker compose up -d
```

## Biến môi trường

| Biến | Mô tả | Mặc định |
|------|-------|----------|
| ADMIN_USER | Tài khoản admin | admin |
| ADMIN_PASSWORD | Mật khẩu admin | changeme123 |
| DATABASE_URL | URL database SQLite | file:/app/data/app.db |
| MAX_UPLOAD_MB | Giới hạn upload (MB) | 20 |
| TZ | Múi giờ | Asia/Ho_Chi_Minh |
