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
/app/data/photos/         # Ảnh upload
/app/data/photos/{albumId}/  # Ảnh theo album
```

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

## Biến môi trường

| Biến | Mô tả | Mặc định |
|------|-------|----------|
| ADMIN_USER | Tài khoản admin | admin |
| ADMIN_PASSWORD | Mật khẩu admin | changeme123 |
| DATABASE_URL | URL database SQLite | file:/app/data/app.db |
| MAX_UPLOAD_MB | Giới hạn upload (MB) | 20 |
| TZ | Múi giờ | Asia/Ho_Chi_Minh |