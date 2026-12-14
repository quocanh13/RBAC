require("dotenv").config({ quiet: true });

const { configureDns } = require("./utils/dns");
configureDns();

const mongoose = require("mongoose");
const bcrypt = require("bcryptjs");
const Permission = require("./models/Permission");
const Role = require("./models/Role");
const User = require("./models/User");

// ---------------------------------------------------------------------------
// LƯU Ý: seed.js XÓA toàn bộ dữ liệu của 3 collection permissions/roles/users
// rồi tạo lại. Chỉ chạy khi đang phát triển.
//
// TODO: thay các thông tin mẫu dưới đây bằng dữ liệu THẬT của bạn và nhóm
// (mục 1.11 – Dữ liệu tối thiểu), hoặc đặt biến môi trường SEED_ADMIN_* trong .env
// ---------------------------------------------------------------------------

const PERMISSIONS = [
  ["users:read", "Xem danh sách và chi tiết người dùng"],
  ["users:create", "Tạo người dùng"],
  ["users:update", "Sửa thông tin, khóa/mở khóa người dùng"],
  ["users:delete", "Xóa người dùng"],
  ["roles:read", "Xem vai trò và quyền của vai trò"],
  ["roles:create", "Tạo vai trò"],
  ["roles:update", "Sửa vai trò, thay bộ quyền của vai trò"],
  ["roles:delete", "Xóa vai trò"],
  ["roles:assign", "Gán / gỡ vai trò cho người dùng"],
  ["permissions:read", "Xem danh mục quyền"],
].map(([code, description]) => ({
  code,
  resource: code.split(":")[0],
  action: code.split(":")[1],
  description,
}));

const ALL_PERMISSIONS = PERMISSIONS.map((p) => p.code);

// Ma trận quyền ở mục II.1.5
const ROLES = [
  {
    code: "super-admin",
    name: "Quản trị viên tối cao",
    description: "Toàn quyền trên hệ thống",
    isSystem: true,
    permissions: ALL_PERMISSIONS,
  },
  {
    code: "user-manager",
    name: "Quản lý người dùng",
    description: "Quản lý người dùng và gán vai trò",
    isSystem: true,
    permissions: [
      "users:read",
      "users:create",
      "users:update",
      "roles:read",
      "roles:assign",
      "permissions:read",
    ],
  },
  {
    code: "auditor",
    name: "Kiểm toán viên",
    description: "Chỉ xem dữ liệu và vai trò",
    isSystem: true,
    permissions: ["users:read", "roles:read", "permissions:read"],
  },
  {
    code: "member",
    name: "Thành viên",
    description: "Người dùng thông thường, không có quyền quản trị",
    isSystem: true,
    permissions: [],
  },
  {
    // Vai trò tự tạo (không hệ thống) – mục 1.11
    code: "tro-giang",
    name: "Trợ giảng",
    description: "Hỗ trợ xem danh sách người dùng",
    isSystem: false,
    permissions: ["users:read", "roles:read"],
  },
];

const ADMIN_EMAIL = process.env.SEED_ADMIN_EMAIL || "admin@sis.hust.edu.vn";
const ADMIN_NAME = process.env.SEED_ADMIN_NAME || "Quản trị viên";
const ADMIN_PHONE = process.env.SEED_ADMIN_PHONE || null;
const DEFAULT_PASSWORD = process.env.SEED_DEFAULT_PASSWORD || "Admin@2026";
const ADMIN_PASSWORD = process.env.SEED_ADMIN_PASSWORD || DEFAULT_PASSWORD;

const USERS = [
  {
    email: ADMIN_EMAIL,
    fullName: ADMIN_NAME,
    phone: ADMIN_PHONE,
    password: ADMIN_PASSWORD,
    roles: ["super-admin"],
  },
  {
    email: "manager@sis.hust.edu.vn",
    fullName: "Nguyễn Văn Quản",
    phone: "+84901000001",
    roles: ["user-manager"],
  },
  {
    email: "auditor@sis.hust.edu.vn",
    fullName: "Trần Thị Kiểm",
    phone: "+84901000002",
    roles: ["auditor"],
  },
  {
    email: "member1@sis.hust.edu.vn",
    fullName: "Lê Thành Viên",
    phone: null,
    roles: ["member"],
  },
  {
    email: "member2@sis.hust.edu.vn",
    fullName: "Phạm Thành Viên",
    phone: null,
    roles: ["member"],
  },
  {
    email: "member3@sis.hust.edu.vn",
    fullName: "Hoàng Thành Viên",
    phone: null,
    roles: ["member"],
  },
  {
    email: "trogiang@sis.hust.edu.vn",
    fullName: "Đỗ Trợ Giảng",
    phone: null,
    roles: ["member", "tro-giang"],
  },
];

(async () => {
  if (!process.env.MONGODB_URI) {
    console.error("Thiếu biến môi trường MONGODB_URI. Hãy cấu hình trong file .env.");
    process.exit(1);
  }

  try {
    await mongoose.connect(process.env.MONGODB_URI);

    console.log(
      "Đang xóa dữ liệu cũ của permissions, roles, users..."
    );
    await Promise.all([
      Permission.deleteMany({}),
      Role.deleteMany({}),
      User.deleteMany({}),
    ]);

    // Tạo unique index trước khi insert
    await Promise.all([Permission.init(), Role.init(), User.init()]);

    await Permission.insertMany(PERMISSIONS);
    const roles = await Role.insertMany(ROLES);
    const roleId = Object.fromEntries(
      roles.map((r) => [r.code, r._id])
    );

    for (const u of USERS) {
      await User.create({
        email: u.email,
        fullName: u.fullName,
        phone: u.phone ?? null,
        passwordHash: await bcrypt.hash(u.password || DEFAULT_PASSWORD, 10),
        roles: u.roles.map((code) => roleId[code]).filter(Boolean),
      });
    }

    console.log(
      `Đã tạo ${PERMISSIONS.length} quyền, ${roles.length} vai trò, ${USERS.length} người dùng.`
    );
    console.log(`Tài khoản super-admin: ${ADMIN_EMAIL} / ${ADMIN_PASSWORD}`);
    console.log(`Mật khẩu các tài khoản mẫu khác: ${DEFAULT_PASSWORD}`);
  } catch (err) {
    console.error("Seed thất bại:", err.message);
    process.exitCode = 1;
  } finally {
    await mongoose.disconnect();
  }
})();
