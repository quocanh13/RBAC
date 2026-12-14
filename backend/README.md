# Backend – Quản lý người dùng & Phân quyền RBAC

Backend Node.js/Express + MongoDB (Mongoose) cho bài Ex3. Toàn bộ thông tin nhạy cảm
(URL MongoDB, tài khoản, mật khẩu, JWT secret, origin CORS…) được đọc từ biến môi trường
trong `backend/.env`.

## 1. Cài đặt

```bash
cd backend
npm install
cp .env.example .env   # sau đó điền giá trị thật vào .env
```

File `.env` cần có:

| Biến | Ý nghĩa |
| --- | --- |
| `PORT` | Cổng server (mặc định `3001`) |
| `MONGODB_URI` | Chuỗi kết nối MongoDB, ví dụ `mongodb+srv://<MSSV>:<MSSV>@<cluster>/it4409_rbac` |
| `JWT_SECRET` | Khóa ký JWT, chuỗi ngẫu nhiên dài |
| `ACCESS_TOKEN_TTL` | Thời gian sống access token (giây, mặc định `3600`) |
| `CORS_ORIGINS` | Danh sách origin được phép, phân tách bằng dấu phẩy |
| `DNS_SERVERS` | (Tùy chọn) DNS resolver riêng cho Node, ví dụ `8.8.8.8,1.1.1.1`, dùng khi mạng chặn truy vấn SRV |
| `SEED_ADMIN_EMAIL` | Email super-admin đầu tiên (dùng cho `seed.js`) |
| `SEED_ADMIN_NAME` | Họ tên super-admin đầu tiên |
| `SEED_ADMIN_PHONE` | Số điện thoại super-admin (E.164) |
| `SEED_ADMIN_PASSWORD` | Mật khẩu super-admin |
| `SEED_DEFAULT_PASSWORD` | Mật khẩu các tài khoản mẫu còn lại |

## 2. Tạo dữ liệu mẫu

```bash
npm run seed
```

> Lệnh này **xóa toàn bộ** dữ liệu trong 3 collection `permissions`, `roles`, `users`
> rồi tạo lại: 10 quyền, 5 vai trò (4 hệ thống + `tro-giang`), 7 người dùng.

Nhớ sửa `USERS` trong `seed.js` (hoặc đặt `SEED_ADMIN_*` trong `.env`) thành thông tin
thật của bạn và nhóm trước khi nộp bài.

## 3. Chạy server

```bash
npm start
# hoặc
npm run dev   # tự khởi động lại khi sửa file (node --watch)
```

Base URL: `http://localhost:3001/api/v1`

## 4. Cấu trúc thư mục

```
backend/
├── .env                # cấu hình thật (không commit)
├── .env.example        # mẫu biến môi trường
├── server.js           # khởi tạo app, CORS, routes, error handler
├── seed.js             # tạo dữ liệu mẫu
├── models/
│   ├── Permission.js
│   ├── Role.js
│   └── User.js
├── middleware/
│   └── auth.js         # authenticate, requirePermission
├── routes/
│   ├── auth.js         # /auth/tokens, /me
│   ├── users.js        # /users/...
│   ├── roles.js        # /roles/...
│   └── permissions.js  # /permissions
└── utils/
    ├── http.js         # lỗi thống nhất, phân trang, biểu diễn tài nguyên
    └── rbac.js         # chống leo thang đặc quyền, super-admin cuối cùng
```

## 5. Danh sách endpoint

| Method | URI | Quyền | Thành công |
| --- | --- | --- | --- |
| POST | `/auth/tokens` | công khai | 200 |
| GET | `/me` | đã đăng nhập | 200 |
| GET | `/users` | `users:read` | 200 |
| POST | `/users` | `users:create` | 201 |
| GET | `/users/:userId` | `users:read` | 200 |
| PATCH | `/users/:userId` | `users:update` | 200 |
| DELETE | `/users/:userId` | `users:delete` | 204 |
| GET | `/users/:userId/roles` | `users:read` | 200 |
| PUT | `/users/:userId/roles/:roleId` | `roles:assign` | 204 |
| DELETE | `/users/:userId/roles/:roleId` | `roles:assign` | 204 |
| GET | `/roles` | `roles:read` | 200 |
| POST | `/roles` | `roles:create` | 201 |
| GET | `/roles/:roleId` | `roles:read` | 200 |
| PATCH | `/roles/:roleId` | `roles:update` | 200 |
| DELETE | `/roles/:roleId` | `roles:delete` | 204 |
| GET | `/roles/:roleId/permissions` | `roles:read` | 200 |
| PUT | `/roles/:roleId/permissions` | `roles:update` | 200 |
| GET | `/permissions` | `permissions:read` | 200 |

## 6. Quy ước

- Lỗi: `{ "error": { "code", "message", "details?" } }`.
- Danh sách: `{ "data": [...], "meta": { ... } }` (roles/permissions dùng
  `meta.totalItems`, users dùng `page/limit/totalItems/totalPages`).
- Không endpoint nào trả `passwordHash`; ID trả về ở trường `id` (không có `_id`, `__v`).
- Quyền được tra lại từ CSDL ở **mỗi request** (BR-07), token chỉ chứa `sub`.
- Các quy tắc nghiệp vụ BR-01…BR-09 được kiểm tra ở tầng route/middleware.

## 7. Lỗi DNS khi dùng `mongodb+srv://`

Nếu gặp `MongoDB Error: querySrv ECONNREFUSED ...` (một số router/DNS nội bộ từ chối
truy vấn bản ghi SRV của Node), thêm vào `.env`:

```dotenv
DNS_SERVERS=8.8.8.8,1.1.1.1
```

Hoặc đổi DNS của máy sang `1.1.1.1` / `8.8.8.8`, hoặc dùng chuỗi kết nối `mongodb://`
(không có `+srv`) do Atlas cung cấp.

## 8. Tài khoản mẫu (sau khi seed)

| Email | Vai trò | Mật khẩu |
| --- | --- | --- |
| giá trị `SEED_ADMIN_EMAIL` | super-admin | giá trị `SEED_ADMIN_PASSWORD` |
| `manager@sis.hust.edu.vn` | user-manager | `SEED_DEFAULT_PASSWORD` |
| `auditor@sis.hust.edu.vn` | auditor | `SEED_DEFAULT_PASSWORD` |
| `member1@sis.hust.edu.vn` … | member | `SEED_DEFAULT_PASSWORD` |
| `trogiang@sis.hust.edu.vn` | member + tro-giang | `SEED_DEFAULT_PASSWORD` |
