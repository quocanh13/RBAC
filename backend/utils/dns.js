const dns = require("node:dns");

// Một số router / DNS nội bộ từ chối truy vấn bản ghi SRV của Node (c-ares),
// gây lỗi "querySrv ECONNREFUSED" khi dùng MONGODB_URI dạng mongodb+srv://.
// Đặt DNS_SERVERS trong .env (ví dụ "8.8.8.8,1.1.1.1") để Node dùng resolver khác.
function configureDns() {
  const servers = String(process.env.DNS_SERVERS || "")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);

  if (!servers.length) return;

  try {
    dns.setServers(servers);
  } catch (err) {
    console.warn(`DNS_SERVERS không hợp lệ, bỏ qua: ${err.message}`);
  }
}

module.exports = { configureDns };
