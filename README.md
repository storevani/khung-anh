# Digital Photo Frame

Ứng dụng web trình chiếu ảnh album local cho Android box hoặc Windows tablet, có giao diện admin để quản lý album, thiết bị, lịch chiếu và pairing.

## Stack hiện tại

- Next.js App Router 16.x
- React 19
- TypeScript
- Tailwind CSS
- Prisma ORM
- SQLite
- Sharp
- Docker / Docker Compose
- Package manager: npm

## Cấu trúc dữ liệu

Khi chạy bằng Docker, dữ liệu thật nằm ở thư mục host `./data` và được mount vào container tại `/app/data`.

```text
data/
  app.db                         # SQLite database
  photos/
    {albumId}/
      original/                  # Ảnh đã được Sharp rotate theo EXIF
      thumbs/                    # Thumbnail WebP tối đa 400px
      {old-files}                # Fallback cho ảnh cũ trước Phase 2
backups/                         # File backup .tar.gz
```

Schema Prisma nằm tại `prisma/schema.prisma`, gồm các model chính:

- `Album`
- `Photo`
- `Device`
- `Schedule`
- `PairingSession`

## Cấu hình môi trường

Tạo file `.env`:

```bash
cp .env.example .env
```

Ví dụ cấu hình:

```env
ADMIN_USER=admin
ADMIN_PASSWORD=your-secure-password
ADMIN_SESSION_SECRET=your-long-random-session-secret
ADMIN_COOKIE_SECURE=false
DATABASE_URL="file:/app/data/app.db"
MAX_UPLOAD_MB=20
TZ=Asia/Ho_Chi_Minh
```

Biến môi trường:

| Biến | Mô tả | Mặc định |
| --- | --- | --- |
| `ADMIN_USER` | Tài khoản admin | `admin` |
| `ADMIN_PASSWORD` | Mật khẩu admin | bắt buộc khi chạy Docker/production |
| `ADMIN_SESSION_SECRET` | Secret ký cookie phiên admin, nên khác mật khẩu | dùng `ADMIN_PASSWORD` nếu bỏ trống |
| `ADMIN_COOKIE_SECURE` | Bật cookie `Secure` khi chạy HTTPS | `false` |
| `DATABASE_URL` | SQLite database URL | `file:/app/data/app.db` |
| `MAX_UPLOAD_MB` | Giới hạn upload/import ảnh theo MB | `20` |
| `TZ` | Múi giờ dùng cho lịch chiếu | `Asia/Ho_Chi_Minh` |

Đổi `ADMIN_PASSWORD` trước khi chạy production. Khi dùng Docker Compose, app sẽ yêu cầu biến này thay vì dùng mật khẩu mặc định. Nếu chỉ chạy HTTP trong LAN, giữ `ADMIN_COOKIE_SECURE=false`; chỉ bật `true` khi truy cập admin qua HTTPS.

## Chạy bằng Docker Compose

```bash
docker compose up -d --build
```

Container sẽ:

- Build Next.js production.
- Chạy `npx prisma db push --skip-generate` khi start để đồng bộ SQLite schema.
- Lưu DB và ảnh vào host `./data`.
- Expose app tại `http://localhost:3000`.

Kiểm tra log:

```bash
docker compose logs -f app
```

Dừng app:

```bash
docker compose down
```

## Chạy dev local

```bash
npm install
npx prisma generate
npx prisma db push
npm run dev
```

Mở admin tại:

```text
http://localhost:3000/admin/login
```

## Script npm

```bash
npm run dev
npm run build
npm run start
npm run db:generate
npm run db:push
npm run photos:generate-thumbnails
npm run backup
```

Ghi chú: `npm run backup` cần môi trường có `bash`, ví dụ Linux/macOS/Git Bash trên Windows.

## Luồng sử dụng cơ bản

1. Vào `/admin/login` và đăng nhập bằng tài khoản trong `.env`.
2. Vào **Albums**, tạo album mới.
3. Upload ảnh hoặc import ảnh từ URL.
4. Vào **Devices**, tạo thiết bị thủ công hoặc dùng pairing.
5. Copy URL player dạng `/play/[deviceSlug]`.
6. Mở URL đó trên Android box hoặc Windows tablet.

## Admin

Admin hiện có các trang:

- `/admin/dashboard`: trạng thái online/offline thiết bị, copy URL player, preview.
- `/admin/albums`: tạo/xóa album, upload ảnh, xóa ảnh, import ảnh từ URL.
- `/admin/devices`: tạo/sửa/xóa thiết bị, cấu hình slideshow, image fit, clock/calendar, lịch chiếu.
- `/admin/pairing`: nhập mã pairing để ghép thiết bị mới.
- `/admin/login`: đăng nhập.

Các API dưới `/api/admin/*` đều kiểm tra phiên đăng nhập admin phía server.

## Player

Player nằm tại:

```text
/play/[deviceSlug]
```

Tính năng hiện có:

- Tự tải config từ `/api/player/[slug]/config`.
- Reload config mỗi 30 giây.
- Gửi heartbeat mỗi 15 giây tới `/api/player/[slug]/heartbeat`.
- Slideshow sequential hoặc random.
- Fade transition và Ken Burns nhẹ.
- Hiển thị ảnh theo `imageFit`:
  - `contain`: ảnh đầy đủ, nền đen.
  - `cover`: ảnh phủ kín màn hình.
  - `blur-background`: nền là ảnh phóng to làm mờ, ảnh chính `contain`.
- Clock và mini calendar tùy chọn.
- Widget đặt ở 4 góc.
- Nút fullscreen.
- Auto-hide cursor và nút điều khiển sau 3 giây không thao tác.
- Screen Wake Lock để hạn chế Android/Windows tự sleep khi đang trình chiếu.
- Hỗ trợ trạng thái `sleep` từ lịch chiếu: nền đen, không slideshow, vẫn heartbeat và vẫn hiện đồng hồ nếu bật.

## Giữ màn hình luôn sáng

Player dùng Screen Wake Lock API của trình duyệt. Khi hoạt động thành công, player hiện nhãn:

```text
Man hinh luon sang
```

Nếu trình duyệt không hỗ trợ hoặc bị chặn, player sẽ báo:

```text
Trinh duyet chua ho tro giu sang
Khong bat duoc giu sang
```

Lưu ý triển khai:

- Nên dùng Chrome hoặc Edge mới.
- Wake Lock thường cần HTTPS hoặc `localhost`.
- Trên Android box, tắt battery saver cho browser/kiosk app và đặt Sleep/Screen timeout thành `Never` nếu firmware hỗ trợ.
- Trên Windows tablet, vào Settings > System > Power & battery > Screen and sleep, đặt `When plugged in` thành `Never`.
- Cấu hình OS không sleep vẫn nên bật như lớp dự phòng cho kiosk 24/7.

## Ảnh, thumbnail và EXIF

Upload ảnh hỗ trợ:

- JPEG
- PNG
- WebP
- HEIC/HEIF từ iPhone

Ảnh upload mới được xử lý bằng Sharp:

- `rotate()` để chuẩn hóa EXIF orientation.
- HEIC/HEIF được convert sang JPEG trước khi lưu ảnh chính; player không chiếu trực tiếp file HEIC.
- Lưu ảnh đã chuẩn hóa vào `data/photos/{albumId}/original/`.
- Tạo thumbnail WebP tối đa 400px vào `data/photos/{albumId}/thumbs/`.
- Lưu metadata vào DB: `filePath`, `thumbnailPath`, `width`, `height`, `size`, `mimeType`.

Admin ưu tiên dùng thumbnail. Nếu ảnh cũ chưa có `thumbnailPath`, hệ thống fallback về ảnh gốc và không crash.

Tạo thumbnail cho ảnh cũ:

```bash
npm run photos:generate-thumbnails
```

## Import ảnh từ URL

Trong trang chi tiết album, dùng mục **Import từ URL**.

Quy tắc:

- Tối đa 20 URL mỗi lần.
- Chỉ nhận `http` và `https`.
- Timeout 10 giây.
- Giới hạn dung lượng theo `MAX_UPLOAD_MB`.
- Chỉ nhận content type `image/jpeg`, `image/png`, `image/webp`, `image/heic`, `image/heif`.
- `application/octet-stream` chỉ được chấp nhận cho URL có đuôi `.heic` hoặc `.heif` và chỉ lưu nếu convert thành công.
- Không nhận SVG, HTML hoặc script.
- Ảnh tải về vẫn đi qua pipeline Sharp giống upload thường; HEIC/HEIF được convert sang JPEG rồi tạo thumbnail WebP.

Bảo vệ SSRF:

- Resolve DNS trước khi tải.
- Chặn localhost, loopback, private IP, link-local IPv4/IPv6.
- Không follow redirect tới địa chỉ private/local.
- Kiểm tra lại URL đích ở từng redirect.

## Dashboard online/offline

Player heartbeat cập nhật `Device.lastSeenAt`.

Dashboard tính trạng thái:

- `Online`: `lastSeenAt` trong 45 giây gần nhất.
- `Offline`: quá 45 giây.
- `Never seen`: chưa từng có heartbeat.

Dashboard tự refresh mỗi 15 giây và hiển thị:

- Tên thiết bị.
- Slug.
- Album đang chiếu.
- Last seen dạng dễ đọc.
- Badge trạng thái.
- Nút copy URL player.
- Nút Preview.

## Lịch chiếu theo giờ

Mỗi device có thể bật `scheduleEnabled` và nhiều schedule.

Schedule gồm:

- Tên lịch.
- Ngày trong tuần.
- `startTime` / `endTime` dạng `HH:mm`.
- Action:
  - `PLAY_ALBUM`: chiếu album được chọn.
  - `SLEEP`: màn hình nghỉ.
- `albumId` nullable, bắt buộc khi action là `PLAY_ALBUM`.
- `enabled`.

Hệ thống hỗ trợ khung giờ qua ngày, ví dụ:

```text
22:00 - 07:00
```

Khi không có schedule nào match, player dùng album mặc định của device.

## Pairing thiết bị

Flow cũ tạo device thủ công vẫn dùng được. Pairing giúp ghép nhanh thiết bị mới:

1. Mở `/pair` trên Android box hoặc Windows tablet.
2. Trang hiển thị mã 6 ký tự, hết hạn sau 10 phút.
3. Admin vào `/admin/pairing`, nhập mã và cấu hình thiết bị.
4. Sau khi claim thành công, thiết bị tự chuyển sang `/play/[deviceSlug]`.

Bảo mật pairing:

- Code hết hạn không dùng lại được.
- Code đã claim không dùng lại được.
- API claim yêu cầu admin đã đăng nhập.

## API routes chính

Auth:

- `POST /api/auth/login`
- `POST /api/auth/logout`
- `GET /api/admin/me`

Admin albums/photos:

- `GET /api/admin/albums`
- `POST /api/admin/albums`
- `DELETE /api/admin/albums/[id]`
- `POST /api/admin/albums/[id]/upload`
- `POST /api/admin/albums/[id]/import-url`
- `GET /api/admin/albums/[id]/photo/[filename]`
- `DELETE /api/admin/photos/[id]`
- `GET /api/admin/photos/[id]/thumbnail`

Admin devices/schedules:

- `GET /api/admin/devices`
- `POST /api/admin/devices`
- `PUT /api/admin/devices/[id]`
- `DELETE /api/admin/devices/[id]`
- `GET /api/admin/devices/[id]/schedules`
- `POST /api/admin/devices/[id]/schedules`
- `PUT /api/admin/schedules/[id]`
- `DELETE /api/admin/schedules/[id]`

Pairing:

- `POST /api/pairing/create`
- `GET /api/pairing/status?id=...`
- `POST /api/admin/pairing/claim`
- `GET /api/admin/pairing/pending`

Player:

- `GET /api/player/[slug]/config`
- `POST /api/player/[slug]/heartbeat`
- `GET /api/player/[slug]/photo/[filename]`
- `GET /api/player/[slug]/thumbnail/[id]`

## Backup và restore

Tạo backup:

```bash
npm run backup
```

Script tạo file:

```text
backups/digital-photo-frame-backup-YYYYMMDD-HHMMSS.tar.gz
```

File backup chứa thư mục `./data`, gồm database SQLite và ảnh.

Restore thủ công:

```bash
docker compose down
tar -xzf backups/digital-photo-frame-backup-YYYYMMDD-HHMMSS.tar.gz
docker compose up -d
```

## Kiểm tra build

```bash
npx prisma generate
npm run build
docker compose config
```

Nếu chạy production bằng Docker:

```bash
docker compose up -d --build
docker compose logs -f app
```
