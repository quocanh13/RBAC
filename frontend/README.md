# Frontend – Quản lý Người dùng & Phân quyền (RBAC)

Giao diện React + TypeScript (Vite) cho bài **Ex3. Fullstack RBAC**, bám theo mục
**II.4 Frontend Requirements** và **Bước 3** của đề bài.

## 1. Công nghệ & yêu cầu

- React 19 + TypeScript, Vite.
- Axios với interceptor gắn Bearer token và chuẩn hóa lỗi.
- Backend chạy tại `http://localhost:3001/api/v1` (xem `backend/README.md`).
- Backend cần cho phép origin `http://localhost:5173` trong `CORS_ORIGINS`.

## 2. Chạy ứng dụng

```bash
cd frontend
npm install
npm run dev
```

Mở `http://localhost:5173`.

Build production:

```bash
npm run build   # kết quả trong dist/
npm run preview
```

Kiểm tra lint / type:

```bash
npm run lint
npx tsc -b
```

## 3. Cấu hình API

Mặc định frontend gọi `http://localhost:3001/api/v1`. Khi kiểm thử với mock server
của giảng viên, chỉ cần đổi một chỗ:

```bash
# frontend/.env
VITE_API_BASE=https://<mock-server>/good/api/v1
```

hoặc sửa hằng số `API_BASE` trong `src/api.ts`. Không cần thay đổi component nào.

## 4. Chức năng đã triển khai

| Khu vực | Nội dung |
| --- | --- |
| Đăng nhập | `POST /auth/tokens`, lưu token trong `sessionStorage`, gọi `GET /me`; hiển thị lỗi 401/403/lỗi mạng. |
| Bố cục | Header + tab hiển thị theo `me.permissions`; đăng xuất. |
| Người dùng | Tìm kiếm debounce 400ms (q ≥ 2 ký tự), lọc trạng thái/vai trò, phân trang 5/10/20, STT liên tục. |
| Thao tác người dùng | Thêm, sửa từng phần (PATCH), khóa/mở khóa, xóa mềm có xác nhận; nút tự khóa/tự xóa bị vô hiệu. |
| Modal người dùng | Validation email/họ tên/SĐT/mật khẩu, chuẩn hóa dữ liệu, lỗi server hiển thị đúng ô, checkbox vai trò vượt quyền bị khóa. |
| Gán vai trò | So sánh bộ vai trò ban đầu, gửi PUT/DELETE song song bằng `Promise.allSettled`, báo lỗi từng vai trò; không tự gỡ vai trò của mình. |
| Vai trò | Danh sách, tìm kiếm, phân trang; thêm/sửa/xóa; nhãn hệ thống/tùy chỉnh và số người dùng. |
| Modal vai trò | Mã chỉ nhập khi tạo; quyền nhóm theo resource; vai trò hệ thống và quyền vượt cấp bị khóa; PATCH rồi PUT permissions khi cần. |
| Hồ sơ | Họ tên, email, SĐT, vai trò, quyền hiệu lực nhóm theo resource. |
| Lỗi & thông báo | Toast xanh/đỏ tự ẩn sau 4s; 400 hiển thị theo trường; 401 xóa token và về trang đăng nhập; 403 tải lại `/me`; 404 tải lại danh sách; 409 hiển thị thông điệp server. |
| Responsive | Breakpoint 768px: bảng cuộn ngang, modal 95%, nút tối thiểu 44×44px. |

## 5. Cấu trúc mã nguồn

```
frontend/
├── index.html
└── src/
    ├── api.ts                  Axios instance, interceptor, ApiError, can(), sameId()
    ├── types.ts                Kiểu dữ liệu dùng chung
    ├── utils.ts                Validation, format ngày, nhóm quyền
    ├── App.tsx                 Auth state, tab, toast, bố cục
    ├── index.css               Toàn bộ giao diện + responsive
    └── components/
        ├── LoginPage.tsx
        ├── UsersPage.tsx       Tìm kiếm/lọc/phân trang + modal
        ├── UserTable.tsx
        ├── UserModal.tsx
        ├── RoleAssignModal.tsx
        ├── RolesPage.tsx
        ├── RoleModal.tsx
        ├── MyProfile.tsx
        ├── Pagination.tsx
        ├── Modal.tsx
        ├── Toast.tsx
        └── Icon.tsx
```

## 6. Tài khoản thử nghiệm

Dùng tài khoản đã tạo bởi `npm run seed` ở backend (xem `backend/README.md`):

| Email | Vai trò |
| --- | --- |
| `SEED_ADMIN_EMAIL` trong `backend/.env` | super-admin |
| `manager@sis.hust.edu.vn` | user-manager |
| `auditor@sis.hust.edu.vn` | auditor |
| `member1@sis.hust.edu.vn` | member |
| `trogiang@sis.hust.edu.vn` | member + tro-giang |

Mật khẩu: `SEED_ADMIN_PASSWORD` / `SEED_DEFAULT_PASSWORD` trong `backend/.env`.

Đăng nhập lần lượt các vai trò để kiểm tra tab/nút hiển thị đúng ma trận quyền ở
mục II.4.2 của đề bài.

## 7. Ghi chú

- Ứng dụng dùng Vite + TypeScript thay cho React CDN để có type-safety, HMR và
  build tối ưu; toàn bộ hành vi, API và bố cục giữ đúng đặc tả.
- Token chỉ lưu trong `sessionStorage`; không component nào tự gắn header
  `Authorization` (chỉ request interceptor).
- Mọi thao tác CRUD đều gọi lại API danh sách, không sửa state cục bộ.
