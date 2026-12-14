require("dotenv").config({ quiet: true });

const { configureDns } = require("./utils/dns");
configureDns();

const express = require("express");
const mongoose = require("mongoose");
const cors = require("cors");
const { fail, detail } = require("./utils/http");

const app = express();
app.disable("x-powered-by");

// CORS: chỉ cho phép các origin trong danh sách trắng
// (KHÔNG dùng cors() mở cho mọi origin)
const allowedOrigins = (process.env.CORS_ORIGINS || "")
  .split(",")
  .map((s) => s.trim())
  .filter(Boolean);

app.use(
  cors({
    origin: (origin, cb) => cb(null, !origin || allowedOrigins.includes(origin)),
    methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    allowedHeaders: ["Authorization", "Content-Type"],
    exposedHeaders: ["Location"],
  })
);

app.use(express.json({ limit: "100kb" }));

// Routes
app.use("/api/v1", require("./routes/auth")); // /auth/tokens, /me
app.use("/api/v1/users", require("./routes/users"));
app.use("/api/v1/roles", require("./routes/roles"));
app.use("/api/v1/permissions", require("./routes/permissions"));

// 404 cho endpoint không tồn tại (luôn trả JSON, không trả HTML mặc định)
app.use((req, res) =>
  fail(res, 404, "ENDPOINT_NOT_FOUND", `Không có endpoint ${req.method} ${req.path}.`)
);

// Error handler chung
app.use((err, req, res, next) => {
  if (res.headersSent) return next(err);

  // Body không phải JSON hợp lệ
  if (
    err.type === "entity.parse.failed" ||
    (err instanceof SyntaxError && err.status === 400 && "body" in err)
  ) {
    return fail(res, 400, "MALFORMED_JSON", "Body không phải JSON hợp lệ.");
  }

  if (err.type === "entity.too.large") {
    return fail(res, 413, "PAYLOAD_TOO_LARGE", "Body vượt quá giới hạn cho phép.");
  }

  // Lỗi validation của Mongoose -> 400
  if (err.name === "ValidationError" && err.errors) {
    const details = Object.values(err.errors).map((e) =>
      detail(
        e.path,
        e.kind === "required"
          ? "REQUIRED"
          : e.kind === "enum"
            ? "INVALID_VALUE"
            : "INVALID_VALUE",
        e.message
      )
    );
    return fail(
      res,
      400,
      "VALIDATION_ERROR",
      "Dữ liệu đầu vào không hợp lệ.",
      details
    );
  }

  // Trùng unique index -> 409, phân biệt theo trường bị trùng
  if (err.code === 11000) {
    const field = Object.keys(err.keyPattern || err.keyValue || {})[0];
    if (field === "email") {
      return fail(res, 409, "EMAIL_ALREADY_EXISTS", "Email đã được sử dụng.");
    }
    if (field === "code") {
      return fail(res, 409, "ROLE_CODE_EXISTS", "Mã vai trò đã tồn tại.");
    }
    return fail(res, 409, "CONFLICT", "Dữ liệu bị trùng.");
  }

  // ObjectId sai định dạng (dù các route đã kiểm tra trước)
  if (err.name === "CastError") {
    return fail(res, 400, "VALIDATION_ERROR", "Dữ liệu đầu vào không hợp lệ.", [
      detail(err.path, "INVALID_VALUE", "Giá trị không đúng định dạng."),
    ]);
  }

  console.error(err); // chi tiết chỉ ghi log phía server, không trả ra client
  fail(
    res,
    500,
    "INTERNAL_ERROR",
    "Đã có lỗi phía server. Vui lòng thử lại sau."
  );
});

const PORT = Number(process.env.PORT || 3001);

async function start() {
  const missing = ["MONGODB_URI", "JWT_SECRET"].filter(
    (key) => !process.env[key]
  );
  if (missing.length) {
    console.error(
      `Thiếu biến môi trường: ${missing.join(", ")}. Hãy cấu hình trong file .env.`
    );
    process.exit(1);
  }

  try {
    await mongoose.connect(process.env.MONGODB_URI);
    console.log("Connected to MongoDB");
    app.listen(PORT, () =>
      console.log(`Server running on http://localhost:${PORT}`)
    );
  } catch (err) {
    console.error("MongoDB Error:", err.message);
    process.exit(1);
  }
}

if (require.main === module) start();

module.exports = app;
